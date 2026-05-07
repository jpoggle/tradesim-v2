"""
Live Trading Engine
────────────────────
Runs your chosen strategy automatically every 5 minutes during market hours.
This is the "brain" of the live trading system.

HOW IT WORKS:
  1. Every 5 minutes, it fetches the latest intraday bars
  2. Runs the active strategy's signal logic on that fresh data
  3. If the strategy says BUY and you have no position → places a buy order
  4. If the strategy says SELL and you have a position → closes the position
  5. Logs every decision with a plain-English explanation
  6. Broadcasts the update to the frontend via Server-Sent Events (SSE)

IMPORTANT CONCEPTS:
  Intraday = within a single trading day (positions closed by end of day)
  EOD Flat = "End of Day Flat" — closing all positions before 3:55 PM
             so you don't hold overnight risk. Essential for day trading.
"""

import asyncio
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, Any
from dataclasses import dataclass, field
import json

logger = logging.getLogger(__name__)


@dataclass
class LiveEvent:
    """A single event broadcast to the frontend."""
    type: str           # "trade", "signal", "status", "error", "market"
    timestamp: str
    symbol: str
    message: str        # Plain-English description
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
    """
    Singleton engine that manages live strategy execution.
    Only one strategy can run at a time.
    """

    def __init__(self):
        self.running        = False
        self.symbol         = "AAPL"
        self.strategy_key   = "sma_crossover"
        self.strategy_params = {}
        self.interval_secs  = 300          # 5 minutes
        self.capital        = 10_000.0
        self._task: Optional[asyncio.Task] = None
        self._subscribers: list[asyncio.Queue] = []
        self._event_log: list[dict] = []   # Last 100 events
        self._current_signal = "NONE"      # BUY, SELL, or NONE

    # ── Pub/sub ────────────────────────────────────────────────────────────────

    def subscribe(self) -> asyncio.Queue:
        """Frontend SSE connections subscribe here."""
        q: asyncio.Queue = asyncio.Queue(maxsize=50)
        self._subscribers.append(q)
        return q

    def unsubscribe(self, q: asyncio.Queue):
        self._subscribers.remove(q)

    def _broadcast(self, event: LiveEvent):
        """Send event to all connected frontend clients."""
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

        self.symbol          = symbol.upper()
        self.strategy_key    = strategy_key
        self.strategy_params = params
        self.capital         = capital
        self.running         = True

        self._task = asyncio.create_task(self._loop())
        logger.info(f"🟢 Live engine started: {strategy_key} on {symbol}")

        self._broadcast(LiveEvent(
            type="status",
            timestamp=_now(),
            symbol=self.symbol,
            message=f"Live trading started — running {strategy_key.replace('_', ' ').title()} on {symbol} every 5 minutes.",
            data={"strategy": strategy_key, "symbol": symbol, "capital": capital},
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
            message="Live trading stopped. All positions will remain open until manually closed or market close.",
            data={},
        ))
        logger.info("🔴 Live engine stopped")

    def status(self) -> dict:
        return {
            "running":       self.running,
            "symbol":        self.symbol,
            "strategy":      self.strategy_key,
            "interval_secs": self.interval_secs,
            "current_signal": self._current_signal,
            "event_count":   len(self._event_log),
        }

    # ── Main loop ──────────────────────────────────────────────────────────────

    async def _loop(self):
        """Runs every interval_secs during market hours."""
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
        """One strategy evaluation cycle."""
        from app.services.trading_service import (
            is_market_open, fetch_intraday_bars,
            get_positions, get_account_info,
            place_market_order, close_position, get_latest_price,
        )
        from app.strategies import STRATEGY_REGISTRY
        from app.config import get_settings

        # ── 0. Guard: require real API keys ───────────────────────────────────
        s = get_settings()
        placeholders = {"", "your_key_id_here", "your_secret_key_here"}
        if s.alpaca_api_key in placeholders or s.alpaca_secret_key in placeholders:
            self._broadcast(LiveEvent(
                type="error",
                timestamp=_now(),
                symbol=self.symbol,
                message=(
                    "Live trading requires Alpaca API keys. "
                    "Add your ALPACA_API_KEY and ALPACA_SECRET_KEY to backend/.env, "
                    "then restart the server. Get free keys at alpaca.markets."
                ),
                data={"requires_keys": True},
            ))
            self.running = False
            return

        # ── 1. Check market hours ─────────────────────────────────────────────
        clock = is_market_open()
        if not clock["is_open"]:
            next_open = clock["next_open"]
            self._broadcast(LiveEvent(
                type="market",
                timestamp=_now(),
                symbol=self.symbol,
                message=(
                    f"Market is currently closed. "
                    f"US markets are open Monday–Friday, 9:30 AM – 4:00 PM Eastern. "
                    f"Next open: {next_open[:16].replace('T', ' ')} UTC."
                ),
                data=clock,
            ))
            return

        # ── 2. EOD flat: close all positions at 3:50 PM ET ───────────────────
        now_et = datetime.now(timezone.utc) - timedelta(hours=4)  # rough ET
        if now_et.hour == 15 and now_et.minute >= 50:
            positions = get_positions()
            for pos in positions:
                if pos["symbol"] == self.symbol:
                    close_position(self.symbol, reason="End-of-day flat — closing before market close to avoid overnight risk")
                    self._broadcast(LiveEvent(
                        type="trade",
                        timestamp=_now(),
                        symbol=self.symbol,
                        message=(
                            f"📅 EOD FLAT: Closing {self.symbol} position before market close. "
                            f"Day traders always close positions before 4 PM to avoid overnight risk — "
                            f"news after hours can gap the stock up or down significantly."
                        ),
                        data={"action": "EOD_CLOSE", "symbol": self.symbol},
                    ))
            return

        # ── 3. Fetch latest intraday data ─────────────────────────────────────
        self._broadcast(LiveEvent(
            type="status",
            timestamp=_now(),
            symbol=self.symbol,
            message=f"🔍 Fetching latest 5-minute bars for {self.symbol} and running {self.strategy_key.replace('_', ' ').title()}...",
            data={},
        ))

        df = await fetch_intraday_bars(self.symbol, lookback_minutes=200)

        if df.empty or len(df) < 10:
            self._broadcast(LiveEvent(
                type="status",
                timestamp=_now(),
                symbol=self.symbol,
                message="Not enough intraday data yet. Will check again next cycle.",
                data={},
            ))
            return

        # ── 4. Run strategy ───────────────────────────────────────────────────
        strategy_class = STRATEGY_REGISTRY.get(self.strategy_key)
        if not strategy_class:
            return

        strategy = strategy_class(params=self.strategy_params)
        signals  = strategy.generate_signals(df)

        last_signal = signals[-1] if signals else None
        current_price = float(df["close"].iloc[-1])

        # ── 5. Check news sentiment ───────────────────────────────────────────
        news_override = False
        try:
            from app.services.news_service import fetch_news
            news_articles = await fetch_news(self.symbol, limit=5)
            neg_count = sum(1 for a in news_articles if a["sentiment"] == "negative")
            pos_count = sum(1 for a in news_articles if a["sentiment"] == "positive")
            news_label = f"{len(news_articles)} recent articles — {pos_count} positive, {neg_count} negative"
            if neg_count >= 3:
                news_override = True
                self._broadcast(LiveEvent(
                    type="signal",
                    timestamp=_now(),
                    symbol=self.symbol,
                    message=(
                        f"📰 NEWS CAUTION: {neg_count}/{len(news_articles)} recent headlines are negative for {self.symbol}. "
                        f"Holding off on new buy orders until sentiment improves."
                    ),
                    data={"news_summary": news_label, "neg_count": neg_count, "news_override": True},
                ))
            else:
                overall = "positive" if pos_count > neg_count else "neutral" if pos_count == neg_count else "mixed"
                self._broadcast(LiveEvent(
                    type="signal",
                    timestamp=_now(),
                    symbol=self.symbol,
                    message=f"📰 NEWS CHECK: {news_label}. Overall sentiment: {overall}.",
                    data={"news_summary": news_label, "news_override": False},
                ))
        except Exception as e:
            logger.warning(f"News fetch skipped: {e}")

        # ── 6. Check current position ──────────────────────────────────────────
        positions    = get_positions()
        has_position = any(p["symbol"] == self.symbol for p in positions)
        account      = get_account_info()
        cash         = account["cash"]

        # ── 7. Act on signal ──────────────────────────────────────────────────
        if last_signal and last_signal.action == "BUY" and not has_position and not news_override:
            # How many shares can we afford?
            qty = max(1, int((self.capital * 0.95) // current_price))
            if cash >= qty * current_price:
                order = place_market_order(
                    symbol=self.symbol, qty=qty,
                    side="BUY", reason=last_signal.reason,
                )
                self._current_signal = "BUY"
                self._broadcast(LiveEvent(
                    type="trade",
                    timestamp=_now(),
                    symbol=self.symbol,
                    message=(
                        f"🟢 BUY ORDER PLACED: {qty} shares of {self.symbol} at ~${current_price:.2f} "
                        f"(${qty * current_price:,.2f} total). "
                        f"WHY: {last_signal.reason}"
                    ),
                    data={**order, "price": current_price, "qty": qty},
                ))
            else:
                self._broadcast(LiveEvent(
                    type="status",
                    timestamp=_now(),
                    symbol=self.symbol,
                    message=f"⚠️ Buy signal detected but insufficient cash (${cash:,.2f} available, need ${qty * current_price:,.2f}). Skipping.",
                    data={"cash": cash},
                ))

        elif last_signal and last_signal.action == "BUY" and not has_position and news_override:
            self._current_signal = "HOLD"
            self._broadcast(LiveEvent(
                type="signal",
                timestamp=_now(),
                symbol=self.symbol,
                message=f"⚠️ BUY SIGNAL received but skipped — negative news sentiment is too high for {self.symbol}. Will re-evaluate next cycle.",
                data={"action": "SUPPRESSED", "reason": "negative_news"},
            ))

        elif last_signal and last_signal.action == "SELL" and has_position:
            result = close_position(self.symbol, reason=last_signal.reason)
            self._current_signal = "SELL"
            pos = next((p for p in positions if p["symbol"] == self.symbol), {})
            pl = pos.get("unrealized_pl", 0)
            self._broadcast(LiveEvent(
                type="trade",
                timestamp=_now(),
                symbol=self.symbol,
                message=(
                    f"🔴 SELL ORDER PLACED: Closing {self.symbol} position. "
                    f"Unrealized P&L: ${pl:+.2f}. "
                    f"WHY: {last_signal.reason}"
                ),
                data={**result, "unrealized_pl": pl},
            ))

        else:
            # No action — explain why
            reason = (
                "No position open and no buy signal yet — waiting for the right setup."
                if not has_position else
                "Position is open — holding and waiting for a sell signal."
            )
            self._current_signal = "HOLD"
            self._broadcast(LiveEvent(
                type="signal",
                timestamp=_now(),
                symbol=self.symbol,
                message=f"⏸ HOLD: {reason} Current price: ${current_price:.2f}",
                data={
                    "action": "HOLD",
                    "price": current_price,
                    "has_position": has_position,
                    "account": account,
                },
            ))


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _clean_error(raw: str) -> str:
    """Convert raw exception strings (including HTML 401 pages) to readable messages."""
    if "<html>" in raw.lower() or "401 authorization" in raw.lower():
        return "Alpaca API authentication failed — check ALPACA_API_KEY and ALPACA_SECRET_KEY in backend/.env"
    if "403" in raw or "forbidden" in raw.lower():
        return "Alpaca API permission denied — ensure you are using Paper Trading keys"
    if "connection" in raw.lower() or "timeout" in raw.lower():
        return "Could not reach Alpaca API — check your internet connection"
    return raw[:250]


# Singleton instance
live_engine = LiveEngine()
