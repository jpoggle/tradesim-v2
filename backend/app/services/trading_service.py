"""
Live Trading Service
─────────────────────
Places REAL orders in your Alpaca Paper Trading account.
No real money — but the mechanics are identical to live trading.

HOW ALPACA PAPER TRADING WORKS:
  When you place an order here, Alpaca's paper engine:
  1. Checks if the market is open
  2. Simulates the fill at the real current market price
  3. Updates your paper portfolio balance
  4. Records the trade in your account history

  Your paper account starts with $100,000 of fake money.
  Everything else — prices, order types, execution — is real.
"""

import logging
from datetime import datetime, timezone
from alpaca.trading.client import TradingClient
from alpaca.trading.requests import MarketOrderRequest
from alpaca.trading.enums import OrderSide, TimeInForce
from alpaca.data.historical import StockHistoricalDataClient
from alpaca.data.requests import StockBarsRequest, StockLatestBarRequest
from alpaca.data.timeframe import TimeFrame

from app.config import get_settings

logger = logging.getLogger(__name__)


def _trading_client() -> TradingClient:
    s = get_settings()
    return TradingClient(s.alpaca_api_key, s.alpaca_secret_key, paper=True)


def _data_client() -> StockHistoricalDataClient:
    s = get_settings()
    return StockHistoricalDataClient(s.alpaca_api_key, s.alpaca_secret_key)


# ── Account ────────────────────────────────────────────────────────────────────

def get_account_info() -> dict:
    """
    Fetches your live paper account balance and status.

    KEY TERMS:
      equity       = total value of cash + open positions (your net worth)
      cash         = uninvested money sitting in the account
      buying_power = how much you can spend right now (may include margin)
      day_trade_count = how many day trades you've made today
                        (PDT rule: max 3 in 5 days on accounts under $25k)
    """
    client = _trading_client()
    acct = client.get_account()
    return {
        "equity":           float(acct.equity),
        "cash":             float(acct.cash),
        "buying_power":     float(acct.buying_power),
        "portfolio_value":  float(acct.portfolio_value),
        "day_trade_count":  int(acct.daytrade_count),
        "pattern_day_trader": acct.pattern_day_trader,
        "currency":         acct.currency,
        "status":           acct.status,
    }


# ── Market status ──────────────────────────────────────────────────────────────

def is_market_open() -> dict:
    """
    Checks if the US stock market is currently open.

    US MARKET HOURS: 9:30 AM – 4:00 PM Eastern Time, Monday–Friday.
    Closed on federal holidays (Christmas, Thanksgiving, etc.)

    WHY THIS MATTERS FOR DAY TRADING:
      Day traders ONLY trade during market hours.
      Pre-market (4–9:30 AM) and after-hours (4–8 PM) exist but have
      lower volume and wider bid/ask spreads — not suitable for beginners.
    """
    client = _trading_client()
    clock = client.get_clock()
    return {
        "is_open":    clock.is_open,
        "next_open":  clock.next_open.isoformat(),
        "next_close": clock.next_close.isoformat(),
        "timestamp":  clock.timestamp.isoformat(),
    }


# ── Positions ──────────────────────────────────────────────────────────────────

def get_positions() -> list[dict]:
    """
    Returns all currently open positions in your paper account.

    A POSITION is a stock you own right now.
      unrealized_pl     = profit/loss if you sold right now
      unrealized_plpc   = that P&L as a percentage
      avg_entry_price   = what you paid per share (your cost basis)
      current_price     = what it's worth right now
      market_value      = qty × current_price
    """
    client = _trading_client()
    positions = client.get_all_positions()
    return [
        {
            "symbol":           p.symbol,
            "qty":              float(p.qty),
            "avg_entry_price":  float(p.avg_entry_price),
            "current_price":    float(p.current_price),
            "market_value":     float(p.market_value),
            "unrealized_pl":    float(p.unrealized_pl),
            "unrealized_plpc":  float(p.unrealized_plpc) * 100,
            "side":             p.side,
        }
        for p in positions
    ]


# ── Orders ─────────────────────────────────────────────────────────────────────

def get_recent_orders(limit: int = 20) -> list[dict]:
    """Returns recent orders from your paper account."""
    from alpaca.trading.requests import GetOrdersRequest
    from alpaca.trading.enums import QueryOrderStatus
    client = _trading_client()
    orders = client.get_orders(filter=GetOrdersRequest(
        status=QueryOrderStatus.ALL, limit=limit
    ))
    return [
        {
            "id":          str(o.id),
            "symbol":      o.symbol,
            "side":        o.side.value,
            "qty":         float(o.qty) if o.qty else 0,
            "filled_qty":  float(o.filled_qty) if o.filled_qty else 0,
            "filled_price": float(o.filled_avg_price) if o.filled_avg_price else None,
            "status":      o.status.value,
            "created_at":  o.created_at.isoformat() if o.created_at else None,
            "type":        o.order_type.value,
        }
        for o in orders
    ]


# ── Place order ────────────────────────────────────────────────────────────────

def place_market_order(symbol: str, qty: int, side: str, reason: str = "") -> dict:
    """
    Places a MARKET ORDER — executes immediately at current price.

    MARKET ORDER vs LIMIT ORDER:
      Market Order → "Buy/sell NOW at whatever the current price is"
                     Fast. Guaranteed to fill. Price might slip slightly.
      Limit Order  → "Only buy/sell if price reaches $X"
                     More control. Might not fill if price never hits target.

    We use market orders here for simplicity and guaranteed execution.
    Professional day traders often use limit orders to control entry price.

    TimeInForce.DAY = order expires at market close if not filled.
    """
    client = _trading_client()
    order_side = OrderSide.BUY if side.upper() == "BUY" else OrderSide.SELL

    request = MarketOrderRequest(
        symbol=symbol,
        qty=qty,
        side=order_side,
        time_in_force=TimeInForce.DAY,
    )

    order = client.submit_order(request)
    logger.info(f"📋 Order placed: {side} {qty} {symbol} — {reason}")

    return {
        "id":        str(order.id),
        "symbol":    order.symbol,
        "side":      side,
        "qty":       qty,
        "status":    order.status.value,
        "reason":    reason,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def close_position(symbol: str, reason: str = "") -> dict:
    """Closes an entire open position (full sell)."""
    client = _trading_client()
    try:
        response = client.close_position(symbol)
        logger.info(f"🔴 Closed position: {symbol} — {reason}")
        return {"status": "closed", "symbol": symbol, "reason": reason}
    except Exception as e:
        logger.error(f"Failed to close {symbol}: {e}")
        return {"status": "error", "symbol": symbol, "error": str(e)}


# ── Latest price ───────────────────────────────────────────────────────────────

def get_latest_price(symbol: str) -> float:
    """Gets the most recent trade price for a symbol."""
    client = _data_client()
    bars = client.get_stock_latest_bar(StockLatestBarRequest(symbol_or_symbols=symbol))
    return float(bars[symbol].close)


# ── Intraday bars ──────────────────────────────────────────────────────────────

async def fetch_intraday_bars(symbol: str, lookback_minutes: int = 120):
    """
    Fetches the last N minutes of 5-minute bars for a symbol.

    WHY 5-MINUTE BARS FOR DAY TRADING?
      1-minute bars = very noisy, lots of false signals
      5-minute bars = good balance of speed and reliability
      15-minute bars = smoother but slower signals

      Professional day traders often use multiple timeframes:
      e.g. 15-min to see the trend, 5-min to find entry points.
    """
    import pandas as pd
    from datetime import timedelta

    client = _data_client()
    end   = datetime.now(timezone.utc)
    start = end - timedelta(minutes=lookback_minutes + 60)  # extra buffer

    request = StockBarsRequest(
        symbol_or_symbols=symbol,
        timeframe=TimeFrame.Minute,  # will aggregate to 5-min in engine
        start=start,
        end=end,
    )

    bars = client.get_stock_bars(request)
    df = bars.df

    if isinstance(df.index, pd.MultiIndex):
        df = df.xs(symbol.upper(), level="symbol")

    df.index = pd.to_datetime(df.index, utc=True)
    df = df[["open", "high", "low", "close", "volume"]].sort_index()

    # Resample to 5-minute bars
    df = df.resample("5min").agg({
        "open":   "first",
        "high":   "max",
        "low":    "min",
        "close":  "last",
        "volume": "sum",
    }).dropna()

    return df
