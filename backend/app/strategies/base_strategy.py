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

    def run(self, df: pd.DataFrame, starting_capital: float = 10_000.0) -> StrategyResult:
        """
        Full pipeline: signals → portfolio simulation → metrics.
        This is the method the router calls.
        """
        signals    = self.generate_signals(df)
        indicators = self.get_indicators(df)
        metrics    = self._simulate_portfolio(df, signals, starting_capital)

        return StrategyResult(
            signals=signals,
            indicators=indicators,
            metrics=metrics,
            display_name=self.DISPLAY_NAME,
            explanation=self.EXPLANATION,
        )

    # ── Portfolio Simulator ────────────────────────────────────────────────────

    def _simulate_portfolio(
        self,
        df: pd.DataFrame,
        signals: list[TradeSignal],
        starting_capital: float,
    ) -> PerformanceMetrics:
        """
        Simulates a simple long-only portfolio: buy → hold → sell → repeat.

        ASSUMPTIONS (simplified for learning):
          • No fractional shares — we buy whole shares only
          • No commissions or slippage (real trading has both)
          • We use the close price of the signal bar to execute
          • 100% of available capital per trade (position sizing)

        REAL TRADING NOTE:
          Professional systems spend enormous effort on position sizing,
          slippage modelling, and transaction cost simulation.
          This simplified model is intentionally transparent for learning.
        """
        cash        = starting_capital
        shares_held = 0
        trade_pnls  = []     # Profit/loss per round-trip trade
        portfolio_values = [starting_capital]
        peak_value  = starting_capital

        for sig in sorted(signals, key=lambda s: s.time):
            if sig.action == "BUY" and shares_held == 0 and cash > sig.price:
                # Buy as many whole shares as we can afford
                shares_held = int(cash // sig.price)
                cash -= shares_held * sig.price

            elif sig.action == "SELL" and shares_held > 0:
                proceeds   = shares_held * sig.price
                entry_cost = starting_capital - cash - (shares_held * sig.price) + proceeds
                # Simpler: track PnL as sell_value - buy_cost
                buy_cost   = shares_held * self._find_buy_price(signals, sig.time)
                pnl        = proceeds - buy_cost
                trade_pnls.append(pnl)
                cash       += proceeds
                shares_held = 0

            # Mark-to-market portfolio value at this point
            current_price = self._price_at_time(df, sig.time)
            current_value = cash + shares_held * current_price
            portfolio_values.append(current_value)

            # Track drawdown
            if current_value > peak_value:
                peak_value = current_value

        # Final portfolio value (close any open position at last price)
        last_close  = float(df["close"].iloc[-1])
        final_value = cash + shares_held * last_close

        # ── Metrics calculations ──────────────────────────────────────────────
        total_return_pct = ((final_value - starting_capital) / starting_capital) * 100
        total_trades     = len(trade_pnls)
        win_rate         = (sum(1 for p in trade_pnls if p > 0) / total_trades * 100) if total_trades else 0.0

        # Max Drawdown: largest peak-to-trough decline in portfolio value
        max_dd = 0.0
        peak   = portfolio_values[0]
        for v in portfolio_values:
            if v > peak:
                peak = v
            dd = (peak - v) / peak * 100 if peak > 0 else 0
            if dd > max_dd:
                max_dd = dd

        # Sharpe Ratio (simplified, assumes risk-free rate ≈ 0)
        returns = pd.Series(portfolio_values).pct_change().dropna()
        sharpe  = (returns.mean() / returns.std() * np.sqrt(252)) if returns.std() > 0 else 0.0

        return PerformanceMetrics(
            total_return_pct=round(total_return_pct, 2),
            total_trades=total_trades,
            win_rate_pct=round(win_rate, 1),
            max_drawdown_pct=round(max_dd, 2),
            sharpe_ratio=round(float(sharpe), 3),
            final_portfolio_value=round(final_value, 2),
            starting_capital=starting_capital,
        )

    def _find_buy_price(self, signals: list[TradeSignal], sell_time: int) -> float:
        """Find the price of the most recent BUY before this SELL."""
        buys = [s for s in signals if s.action == "BUY" and s.time < sell_time]
        return buys[-1].price if buys else 0.0

    def _price_at_time(self, df: pd.DataFrame, unix_time: int) -> float:
        """Get the close price closest to a Unix timestamp."""
        try:
            ts = pd.Timestamp(unix_time, unit="s", tz="UTC")
            idx = df.index.get_indexer([ts], method="nearest")[0]
            return float(df["close"].iloc[idx])
        except Exception:
            return float(df["close"].iloc[-1])
