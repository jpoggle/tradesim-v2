"""
Base Strategy — Abstract foundation for all trading strategies.

WHAT IS A TRADING STRATEGY?
  A strategy is a set of rules that tells you WHEN to buy and WHEN to sell.
  No guessing, no emotions — just rules applied consistently.

  Good strategies have:
    1. An ENTRY signal  — when to open a position (buy)
    2. An EXIT signal   — when to close a position (sell)
    3. RISK RULES       — how much to invest, stop-loss levels

  The goal of backtesting is to apply these rules to historical data and
  see how they *would have* performed — before risking real money.

IMPORTANT DISCLAIMER:
  Past performance does NOT guarantee future results.
  Backtesting tells you "how the strategy *would have* worked on this specific
  historical window." Markets constantly change.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
import pandas as pd
import numpy as np

from app.models.trade import TradeSignal, PerformanceMetrics, IndicatorSeries


@dataclass
class StrategyResult:
    """Everything produced by running a strategy on historical data."""
    signals: list[TradeSignal] = field(default_factory=list)
    indicators: list[IndicatorSeries] = field(default_factory=list)
    metrics: PerformanceMetrics = None
    display_name: str = ""
    explanation: str = ""


class BaseStrategy(ABC):
    """
    All strategies inherit from this class.
    Subclasses only need to implement `generate_signals()` and `get_indicators()`.
    Portfolio simulation logic lives here — shared across all strategies.
    """

    DISPLAY_NAME: str = "Base Strategy"
    EXPLANATION: str = ""

    def __init__(self, params: dict):
        self.params = params

    @abstractmethod
    def generate_signals(self, df: pd.DataFrame) -> list[TradeSignal]:
        """
        Analyse the DataFrame and return a list of BUY/SELL signals.
        Each signal is tied to a specific bar's timestamp and price.
        """
        ...

    @abstractmethod
    def get_indicators(self, df: pd.DataFrame) -> list[IndicatorSeries]:
        """Return the indicator series that should be drawn on the chart."""
        ...

    def run(
        self,
        df: pd.DataFrame,
        starting_capital: float = 10_000.0,
        stop_loss_pct: float = 0.0,
        position_size_pct: float = 100.0,
    ) -> StrategyResult:
        """Full pipeline: signals → stop-loss injection → portfolio simulation → metrics."""
        signals = self.generate_signals(df)
        if stop_loss_pct > 0:
            signals = self._apply_stop_loss(df, signals, stop_loss_pct)
        indicators = self.get_indicators(df)
        metrics    = self._simulate_portfolio(df, signals, starting_capital, position_size_pct)
        return StrategyResult(
            signals=signals,
            indicators=indicators,
            metrics=metrics,
            display_name=self.DISPLAY_NAME,
            explanation=self.EXPLANATION,
        )

    # ── Stop-Loss Injector ─────────────────────────────────────────────────────

    def _apply_stop_loss(
        self,
        df: pd.DataFrame,
        signals: list[TradeSignal],
        stop_loss_pct: float,
    ) -> list[TradeSignal]:
        """
        Scans every bar between a BUY and the next SELL. If the bar's low price
        drops to or below (entry × (1 - stop_loss_pct/100)), injects a synthetic
        SELL at the stop-loss price, cutting the loss before it worsens.
        """
        bar_by_ts    = {int(idx.timestamp()): row for idx, row in df.iterrows()}
        sig_by_time  = {s.time: s for s in signals}
        all_ts_sorted = sorted(bar_by_ts.keys())

        result       = []
        in_position  = False
        entry_price  = 0.0

        for ts in all_ts_sorted:
            row = bar_by_ts[ts]

            if in_position:
                stop_price = entry_price * (1.0 - stop_loss_pct / 100.0)
                if float(row["low"]) <= stop_price:
                    result.append(TradeSignal(
                        time=ts,
                        action="SELL",
                        price=round(stop_price, 2),
                        reason=f"Stop-loss triggered at {stop_loss_pct}% below entry (${entry_price:.2f})",
                    ))
                    in_position = False
                    continue  # skip any regular signal on this bar

            sig = sig_by_time.get(ts)
            if sig:
                if sig.action == "BUY" and not in_position:
                    result.append(sig)
                    entry_price = sig.price
                    in_position = True
                elif sig.action == "SELL" and in_position:
                    result.append(sig)
                    in_position = False

        return result

    # ── Portfolio Simulator ────────────────────────────────────────────────────

    def _simulate_portfolio(
        self,
        df: pd.DataFrame,
        signals: list[TradeSignal],
        starting_capital: float,
        position_size_pct: float = 100.0,
    ) -> PerformanceMetrics:
        """
        Simulates a long-only portfolio: buy → hold → sell → repeat.

        position_size_pct controls how much of available cash is deployed
        per trade (100 = all-in, 50 = half position, etc.).
        """
        cash        = starting_capital
        shares      = 0
        entry_price = 0.0
        trade_pnls  = []
        portfolio_values = [starting_capital]

        for sig in sorted(signals, key=lambda s: s.time):
            if sig.action == "BUY" and shares == 0 and cash > sig.price:
                allocated   = cash * (position_size_pct / 100.0)
                shares      = int(allocated // sig.price)
                if shares > 0:
                    cash       -= shares * sig.price
                    entry_price = sig.price

            elif sig.action == "SELL" and shares > 0:
                proceeds = shares * sig.price
                pnl      = proceeds - (shares * entry_price)
                trade_pnls.append(pnl)
                cash    += proceeds
                shares   = 0

            current_price = self._price_at_time(df, sig.time)
            portfolio_values.append(cash + shares * current_price)

        last_close  = float(df["close"].iloc[-1])
        final_value = cash + shares * last_close

        # ── Core metrics ──────────────────────────────────────────────────────
        total_return_pct = ((final_value - starting_capital) / starting_capital) * 100
        total_trades     = len(trade_pnls)
        wins   = [p for p in trade_pnls if p > 0]
        losses = [p for p in trade_pnls if p < 0]
        win_rate = (len(wins) / total_trades * 100) if total_trades else 0.0

        max_dd = 0.0
        peak   = portfolio_values[0]
        for v in portfolio_values:
            if v > peak:
                peak = v
            dd = (peak - v) / peak * 100 if peak > 0 else 0
            if dd > max_dd:
                max_dd = dd

        returns = pd.Series(portfolio_values).pct_change().dropna()
        sharpe  = (returns.mean() / returns.std() * np.sqrt(252)) if returns.std() > 0 else 0.0

        # ── Expert metrics ────────────────────────────────────────────────────
        neg_returns  = returns[returns < 0]
        sortino = (
            returns.mean() / neg_returns.std() * np.sqrt(252)
            if len(neg_returns) > 0 and neg_returns.std() > 0 else 0.0
        )
        calmar = (total_return_pct / max_dd) if max_dd > 0 else 0.0

        gross_win    = sum(wins)        if wins   else 0.0
        gross_loss   = abs(sum(losses)) if losses else 0.0
        profit_factor = (
            gross_win / gross_loss if gross_loss > 0
            else (99.0 if gross_win > 0 else 0.0)
        )
        avg_win_pct  = (np.mean(wins)   / starting_capital * 100) if wins   else 0.0
        avg_loss_pct = (np.mean(losses) / starting_capital * 100) if losses else 0.0

        return PerformanceMetrics(
            total_return_pct=round(total_return_pct, 2),
            total_trades=total_trades,
            win_rate_pct=round(win_rate, 1),
            max_drawdown_pct=round(max_dd, 2),
            sharpe_ratio=round(float(sharpe), 3),
            final_portfolio_value=round(final_value, 2),
            starting_capital=starting_capital,
            sortino_ratio=round(float(sortino), 3),
            calmar_ratio=round(float(calmar), 3),
            profit_factor=round(float(min(profit_factor, 99.0)), 2),
            avg_win_pct=round(float(avg_win_pct), 2),
            avg_loss_pct=round(float(avg_loss_pct), 2),
        )

    def _price_at_time(self, df: pd.DataFrame, unix_time: int) -> float:
        """Get the close price closest to a Unix timestamp."""
        try:
            ts = pd.Timestamp(unix_time, unit="s", tz="UTC")
            idx = df.index.get_indexer([ts], method="nearest")[0]
            return float(df["close"].iloc[idx])
        except Exception:
            return float(df["close"].iloc[-1])
