"""
Market Data Service
────────────────────
Fetches historical OHLCV bars for backtesting.

Data sources (in priority order):
  1. Yahoo Finance (yfinance) — free, no API key required, used by default
  2. Alpaca Paper Trading     — used when ALPACA_API_KEY / ALPACA_SECRET_KEY are
                               set in .env with real (non-placeholder) values

DATA FLOW:
  Data source → this service → DataFrame → strategies → SimulationResult → frontend
"""

import asyncio
import logging
import pandas as pd
import yfinance as yf
from datetime import datetime, timezone

from app.config import get_settings

logger = logging.getLogger(__name__)

_PLACEHOLDER_VALUES = {"", "your_key_id_here", "your_secret_key_here"}


def _has_real_alpaca_keys() -> bool:
    s = get_settings()
    return (
        s.alpaca_api_key not in _PLACEHOLDER_VALUES
        and s.alpaca_secret_key not in _PLACEHOLDER_VALUES
    )


def _fetch_via_alpaca_sync(symbol: str, start_date: str, end_date: str) -> pd.DataFrame:
    from alpaca.data.historical import StockHistoricalDataClient
    from alpaca.data.requests import StockBarsRequest
    from alpaca.data.timeframe import TimeFrame

    s = get_settings()
    client = StockHistoricalDataClient(s.alpaca_api_key, s.alpaca_secret_key)
    request = StockBarsRequest(
        symbol_or_symbols=symbol.upper(),
        timeframe=TimeFrame.Day,
        start=datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=timezone.utc),
        end=datetime.strptime(end_date, "%Y-%m-%d").replace(tzinfo=timezone.utc),
    )
    bars = client.get_stock_bars(request)
    df = bars.df
    if isinstance(df.index, pd.MultiIndex):
        df = df.xs(symbol.upper(), level="symbol")
    df.index = pd.to_datetime(df.index, utc=True)
    return df[["open", "high", "low", "close", "volume"]].sort_index()


def _fetch_via_yfinance_sync(symbol: str, start_date: str, end_date: str) -> pd.DataFrame:
    ticker = yf.Ticker(symbol.upper())
    df = ticker.history(start=start_date, end=end_date, auto_adjust=True)
    if df.empty:
        raise ValueError(
            f"No data returned for {symbol} between {start_date} and {end_date}. "
            "Check the ticker symbol and date range (markets are closed on weekends/holidays)."
        )
    df.columns = [c.lower() for c in df.columns]
    df = df[["open", "high", "low", "close", "volume"]].copy()
    df.index = pd.to_datetime(df.index, utc=True)
    return df.sort_index()


async def fetch_historical_bars(
    symbol: str,
    start_date: str,
    end_date: str,
) -> pd.DataFrame:
    """
    Downloads daily OHLCV bars for a symbol over a date range.
    Futures symbols (NQ, ES, YM, RTY, MNQ, MES) are fetched from yfinance.
    Stocks try Alpaca first, fall back to yfinance.
    All blocking I/O runs in a thread pool to avoid blocking the event loop.
    """
    from app.services.futures_service import is_futures_symbol, fetch_futures_historical

    if is_futures_symbol(symbol):
        return await fetch_futures_historical(symbol, start_date, end_date)

    if _has_real_alpaca_keys():
        try:
            logger.info(f"Fetching {symbol} via Alpaca ({start_date} → {end_date})")
            df = await asyncio.to_thread(_fetch_via_alpaca_sync, symbol, start_date, end_date)
            if not df.empty:
                return df
        except Exception as e:
            logger.warning(f"Alpaca fetch failed for {symbol}, falling back to yfinance: {e}")

    logger.info(f"Fetching {symbol} via Yahoo Finance ({start_date} → {end_date})")
    df = await asyncio.to_thread(_fetch_via_yfinance_sync, symbol, start_date, end_date)

    if df.empty:
        raise ValueError(
            f"No data returned for {symbol} between {start_date} and {end_date}. "
            "Check the ticker symbol and date range."
        )

    return df


async def get_available_symbols() -> list[str]:
    return [
        # Stocks
        "AAPL",  "MSFT",  "TSLA",  "NVDA",  "AMZN",
        "GOOGL", "META",  "NFLX",  "AMD",   "INTC",
        "V",     "JPM",   "BAC",   "GS",
        "XOM",   "CVX",
        "BABA",  "UBER",  "COIN",  "PLTR",
        # ETFs
        "SPY",   "QQQ",   "DIA",   "IWM",
        "GLD",   "SLV",
        # Futures (signals from actual futures, executed via ETF proxy)
        "NQ",    "ES",    "YM",    "RTY",
        "MNQ",   "MES",
        "GC",    "SI",    "CL",
    ]
