"""
Live Trading Engine
────────────────────
Runs your chosen strategy automatically every 60 seconds during market hours.

HOW IT WORKS:
  1. Every 60 seconds it fetches the latest 5-minute intraday bars
  2. Runs the active strategy's signal logic on that fresh data
  3. BUY signal + no open position  → places a buy order
  4. SELL signal + open position    → closes the position
  5. Logs every decision with a plain-English explanation
  6. Broadcasts updates to the frontend via Server-Sent Events

FUTURES SUPPORT:
  Futures symbols (NQ, ES, YM, RTY, MNQ, MES) are fully supported.
  Price signals come from real futures data (via yfinance).
  Orders are executed on the matching index ETF (QQQ, SPY, DIA, IWM)
  because Alpaca paper accounts trade equities — not futures contracts.
  This is disclosed in every trade message.
"""

import asyncio
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional
from dataclasses import dataclass, field
import json

logger = logging.getLogger(__name__)


@dataclass
class LiveEvent:
    type: str       # "trade", "signal", "status", "error", "market"
    timestamp: str
    symbol: str
    message: str
    data: dict = field(default_factory=dict)

    def to_sse(self) -> str:
        payload = {
            "type":      self.type,
            "timestamp": self.timestamp,
            "symbol":    self.symbol,
            "message":   self.message,
            "data":      self.data,
        }
        return f"data: {json.dumps(payload)}\n\n"


class LiveEngine:
    """Singleton engine that manages live strategy execution."""

    def __init__(self):
        self.running         = False
        self.symbol          = "AAPL"
        self.strategy_key    = "sma_crossover"
        self.strategy_params = {}
        self.interval_secs   = 60          # check every 60 seconds
        self.capital         = 10_000.0
        self._task: Optional[asyncio.Task] = None
        self._subscribers: list[asyncio.Queue] = []
        self._event_log: list[dict] = []
        self._current_signal = "NONE"

    # ── Pub/sub ────────────────────────────────────────────────────────────────

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=50)
        self._subscribers.append(q)
        return q

    def unsubscribe(self, q: asyncio.Queue):
        self._subscribers.remove(q)

    def _broadcast(self, event: LiveEvent):
        self._event_log.append(json.loads(event.to_sse().replace("data: ", "").strip()))
        if len(self._event_log) > 100:
            self._event_log.pop(0)
        for q in list(self._subscribers):
            try:
                q.put_nowait(event.to_sse())
            except asyncio.QueueFull:
                pass

    def get_event_log(self) -> list[dict]:
        return list(reversed(self._event_log))

    # ── Control ────────────────────────────────────────────────────────────────

    def start(self, symbol: str, strategy_key: str, params: dict, capital: float):
        if self.running:
            self.stop()

        from app.services.futures_service import is_futures_symbol, get_futures_info
        self.symbol          = symbol.upper()
        self.strategy_key    = strategy_key
        self.strategy_params = params
        self.capital         = capital
        self.running         = True
        self._task = asyncio.create_task(self._loop())

        is_fut = is_futures_symbol(self.symbol)
        if is_fut:
            info = get_futures_info(self.symbol)
            detail = f"{info['name']} — signals from {self.symbol}, executed via {info['exec_symbol']}"
        else:
            detail = f"{strategy_key.replace('_', ' ').title()} on {symbol}"

        logger.info(f"🟢 Live engine started: {strategy_key} on {symbol}")
        self._broadcast(LiveEvent(
            type="status",
            timestamp=_now(),
            symbol=self.symbol,
            message=f"Live trading started — {detail}. Checking every 60 seconds.",
            data={"strategy": strategy_key, "symbol": symbol, "capital": capital, "is_futures": is_fut},
        ))

    def stop(self):
        self.running = False
        if self._task:
            self._task.cancel()
            self._task = None
        self._broadcast(LiveEvent(
            type="status",
            timestamp=_now(),
            symbol=self.symbol,
            message="Live trading stopped. Open positions remain until manually closed or market close.",
            data={},
        ))
        logger.info("🔴 Live engine stopped")

    def status(self) -> dict:
        return {
            "running":        self.running,
            "symbol":         self.symbol,
            "strategy":       self.strategy_key,
            "interval_secs":  self.interval_secs,
            "current_signal": self._current_signal,
            "event_count":    len(self._event_log),
        }

    # ── Main loop ──────────────────────────────────────────────────────────────

    async def _loop(self):
        while self.running:
            try:
                await self._tick()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Live engine error: {e}", exc_info=True)
                msg = _clean_error(str(e))
                self._broadcast(LiveEvent(
                    type="error",
                    timestamp=_now(),
                    symbol=self.symbol,
                    message=f"Error: {msg} — will retry next cycle.",
                    data={"error": msg},
                ))
            await asyncio.sleep(self.interval_secs)

    async def _tick(self):
        """One strategy evaluation cycle — runs every 60 seconds."""
        from app.services.trading_service import (
            is_market_open, fetch_intraday_bars,
            get_positions, get_account_info,
            place_market_order, close_position, get_latest_price,
        )
        from app.services.futures_service import (
            is_futures_symbol, get_futures_info, fetch_futures_intraday,
        )
        from app.strategies import STRATEGY_REGISTRY
        from app.config import get_settings

        # ── 0. Require real API keys ──────────────────────────────────────────
        s = get_settings()
        placeholders = {"", "your_key_id_here", "your_secret_key_here"}
        if s.alpaca_api_key in placeholders or s.alpaca_secret_key in placeholders:
            self._broadcast(LiveEvent(
                type="error", timestamp=_now(), symbol=self.symbol,
                message=(
                    "Live trading requires Alpaca API keys. "
                    "Add ALPACA_API_KEY and ALPACA_SECRET_KEY to backend/.env, "
                    "then restart. Get free paper keys at alpaca.markets."
                ),
                data={"requires_keys": True},
            ))
            self.running = False
            return

        # ── 1. Detect asset type ──────────────────────────────────────────────
        is_fut  = is_futures_symbol(self.symbol)
        fut_info = get_futures_info(self.symbol) if is_fut else None
        exec_sym = fut_info["exec_symbol"] if is_fut else self.symbol

        # ── 2. Check market hours ─────────────────────────────────────────────
        if is_fut:
            if not _futures_session_active():
                self._broadcast(LiveEvent(
                    type="market", timestamp=_now(), symbol=self.symbol,
                    message=(
                        f"{fut_info['name']} futures market is closed. "
                        f"Futures trade Sunday 6 PM – Friday 5 PM ET "
                        f"(brief maintenance break 5–6 PM ET daily). Will resume next open window."
                    ),
                    data={"is_futures": True},
                ))
                return
        else:
            clock = is_market_open()
            if not clock["is_open"]:
                next_open = clock["next_open"]
                self._broadcast(LiveEvent(
                    type="market", timestamp=_now(), symbol=self.symbol,
                    message=(
                        f"Market is currently closed. "
                        f"US markets are open Monday–Friday, 9:30 AM – 4:00 PM Eastern. "
                        f"Next open: {next_open[:16].replace('T', ' ')} UTC."
                    ),
                    data=clock,
                ))
                return

        # ── 3. EOD flat at 3:50 PM ET ─────────────────────────────────────────
        now_et = datetime.now(timezone.utc) - timedelta(hours=4)
        if now_et.hour == 15 and now_et.minute >= 50:
            positions = get_positions()
            for pos in positions:
                if pos["symbol"] == exec_sym:
                    close_position(exec_sym, reason="EOD flat — no overnight holds")
                    self._broadcast(LiveEvent(
                        type="trade", timestamp=_now(), symbol=self.symbol,
                        message=(
                            f"📅 EOD FLAT: Closing {exec_sym} position before market close. "
                            f"Day traders always close before 4 PM to avoid overnight gap risk."
                        ),
                        data={"action": "EOD_CLOSE", "exec_symbol": exec_sym},
                    ))
            return

        # ── 4. Fetch intraday bars ────────────────────────────────────────────
        if is_fut:
            self._broadcast(LiveEvent(
                type="status", timestamp=_now(), symbol=self.symbol,
                message=(
                    f"🔍 Fetching {fut_info['name']} 5-min bars and running "
                    f"{self.strategy_key.replace('_', ' ').title()}..."
                ),
                data={},
            ))
            df = await fetch_futures_intraday(self.symbol, lookback_bars=80)
        else:
            self._broadcast(LiveEvent(
                type="status", timestamp=_now(), symbol=self.symbol,
                message=(
                    f"🔍 Fetching latest 5-min bars for {self.symbol} and running "
                    f"{self.strategy_key.replace('_', ' ').title()}..."
                ),
                data={},
            ))
            df = await fetch_intraday_bars(self.symbol, lookback_minutes=400)

        if df.empty or len(df) < 10:
            self._broadcast(LiveEvent(
                type="status", timestamp=_now(), symbol=self.symbol,
                message="Not enough intraday data yet — will check again next cycle.",
                data={},
            ))
            return

        # ── 5. Run strategy ───────────────────────────────────────────────────
        strategy_class = STRATEGY_REGISTRY.get(self.strategy_key)
        if not strategy_class:
            return

        strategy    = strategy_class(params=self.strategy_params)
        signals     = strategy.generate_signals(df)
        last_signal = signals[-1] if signals else None
        futures_price = float(df["close"].iloc[-1])

        # ── 6. News sentiment (stocks only — not meaningful for index futures) ─
        news_override = False
        if not is_fut:
            try:
                from app.services.news_service import fetch_news
                articles  = await fetch_news(self.symbol, limit=5)
                neg_count = sum(1 for a in articles if a["sentiment"] == "negative")
                pos_count = sum(1 for a in articles if a["sentiment"] == "positive")
                label     = f"{len(articles)} articles — {pos_count}+ / {neg_count}−"
                if neg_count >= 3:
                    news_override = True
                    self._broadcast(LiveEvent(
                        type="signal", timestamp=_now(), symbol=self.symbol,
                        message=(
                            f"📰 NEWS CAUTION: {neg_count}/{len(articles)} recent headlines negative. "
                            f"Holding off on buys until sentiment improves."
                        ),
                        data={"news_summary": label, "news_override": True},
                    ))
                else:
                    overall = "positive" if pos_count > neg_count else "neutral" if pos_count == neg_count else "mixed"
                    self._broadcast(LiveEvent(
                        type="signal", timestamp=_now(), symbol=self.symbol,
                        message=f"📰 NEWS: {label}. Overall: {overall}.",
                        data={"news_summary": label},
                    ))
            except Exception as e:
                logger.warning(f"News fetch skipped: {e}")
        else:
            self._broadcast(LiveEvent(
                type="signal", timestamp=_now(), symbol=self.symbol,
                message=(
                    f"📊 {fut_info['name']}: {self.symbol} @ {futures_price:,.2f} | "
                    f"Bars analysed: {len(df)} | Strategy: {self.strategy_key.replace('_',' ').title()}"
                ),
                data={"futures_price": futures_price, "bars": len(df)},
            ))

        # ── 7. Position + account ─────────────────────────────────────────────
        positions    = get_positions()
        has_position = any(p["symbol"] == exec_sym for p in positions)
        account      = get_account_info()
        cash         = account["cash"]

        # Get execution price (ETF price for futures, futures price for stocks)
        if is_fut:
            exec_price = get_latest_price(exec_sym)
            trade_label = f"{exec_sym} ({self.symbol} ETF proxy)"
        else:
            exec_price = futures_price
            trade_label = self.symbol

        # ── 8. Act on signal ──────────────────────────────────────────────────
        if last_signal and last_signal.action == "BUY" and not has_position and not news_override:
            qty = max(1, int((self.capital * 0.95) // exec_price))
            cost = qty * exec_price
            if cash >= cost:
                order = place_market_order(
                    symbol=exec_sym, qty=qty,
                    side="BUY", reason=last_signal.reason,
                )
                self._current_signal = "BUY"
                fut_note = (
                    f" [Futures mode: signals from {self.symbol} @ {futures_price:,.2f}, "
                    f"executed on {exec_sym} @ ${exec_price:.2f}]"
                ) if is_fut else ""
                self._broadcast(LiveEvent(
                    type="trade", timestamp=_now(), symbol=self.symbol,
                    message=(
                        f"🟢 BUY: {qty} × {exec_sym} @ ~${exec_price:.2f} "
                        f"(${cost:,.2f} total).{fut_note} "
                        f"WHY: {last_signal.reason}"
                    ),
                    data={**order, "price": exec_price, "qty": qty, "exec_symbol": exec_sym},
                ))
            else:
                self._broadcast(LiveEvent(
                    type="status", timestamp=_now(), symbol=self.symbol,
                    message=(
                        f"⚠️ Buy signal but insufficient cash "
                        f"(${cash:,.2f} available, need ${cost:,.2f}). Skipping."
                    ),
                    data={"cash": cash},
                ))

        elif last_signal and last_signal.action == "BUY" and not has_position and news_override:
            self._current_signal = "HOLD"
            self._broadcast(LiveEvent(
                type="signal", timestamp=_now(), symbol=self.symbol,
                message=f"⚠️ BUY signal received but suppressed — negative news sentiment. Re-evaluating in 60s.",
                data={"action": "SUPPRESSED", "reason": "negative_news"},
            ))

        elif last_signal and last_signal.action == "SELL" and has_position:
            result = close_position(exec_sym, reason=last_signal.reason)
            self._current_signal = "SELL"
            pos = next((p for p in positions if p["symbol"] == exec_sym), {})
            pl  = pos.get("unrealized_pl", 0)
            fut_note = f" [Futures: {self.symbol} → {exec_sym} proxy]" if is_fut else ""
            self._broadcast(LiveEvent(
                type="trade", timestamp=_now(), symbol=self.symbol,
                message=(
                    f"🔴 SELL: Closing {exec_sym} position.{fut_note} "
                    f"Unrealized P&L: ${pl:+.2f}. "
                    f"WHY: {last_signal.reason}"
                ),
                data={**result, "unrealized_pl": pl, "exec_symbol": exec_sym},
            ))

        else:
            reason = (
                "No position open — waiting for a buy signal."
                if not has_position else
                "Position is open — holding, waiting for a sell signal."
            )
            self._current_signal = "HOLD"
            price_str = (
                f"{self.symbol} @ {futures_price:,.2f} | {exec_sym} @ ${exec_price:.2f}"
                if is_fut else f"${futures_price:.2f}"
            )
            self._broadcast(LiveEvent(
                type="signal", timestamp=_now(), symbol=self.symbol,
                message=f"⏸ HOLD: {reason} Price: {price_str}",
                data={
                    "action":       "HOLD",
                    "price":        futures_price,
                    "exec_price":   exec_price if is_fut else futures_price,
                    "has_position": has_position,
                },
            ))


def _futures_session_active() -> bool:
    """Futures trade Sun 6 PM – Fri 5 PM ET, with 5–6 PM daily maintenance window."""
    from zoneinfo import ZoneInfo
    et = datetime.now(ZoneInfo("America/New_York"))
    wd = et.weekday()
    if wd == 5: return False                    # Saturday — fully closed
    if wd == 6 and et.hour < 18: return False  # Sunday before 6 PM
    if wd == 4 and et.hour >= 17: return False # Friday after 5 PM
    if et.hour == 17: return False             # Daily maintenance 5–6 PM ET
    return True


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _clean_error(raw: str) -> str:
    if "<html>" in raw.lower() or "401 authorization" in raw.lower():
        return "Alpaca API auth failed — check ALPACA_API_KEY and ALPACA_SECRET_KEY in backend/.env"
    if "403" in raw or "forbidden" in raw.lower():
        return "Alpaca API permission denied — ensure you are using Paper Trading keys"
    if "connection" in raw.lower() or "timeout" in raw.lower():
        return "Could not reach Alpaca API — check your internet connection"
    return raw[:250]


# Singleton
live_engine = LiveEngine()
