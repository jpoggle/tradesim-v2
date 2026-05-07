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

import logging
import pandas as pd
import yfinance as yf
from datetime import datetime

from app.config import get_settings

logger = logging.getLogger(__name__)

_PLACEHOLDER_VALUES = {"", "your_key_id_here", "your_secret_key_here"}


def _has_real_alpaca_keys() -> bool:
    s = get_settings()
    return (
        s.alpaca_api_key not in _PLACEHOLDER_VALUES
        and s.alpaca_secret_key not in _PLACEHOLDER_VALUES
    )


async def _fetch_via_alpaca(symbol: str, start_date: str, end_date: str) -> pd.DataFrame:
    from alpaca.data.historical import StockHistoricalDataClient
    from alpaca.data.requests import StockBarsRequest
    from alpaca.data.timeframe import TimeFrame

    s = get_settings()
    client = StockHistoricalDataClient(s.alpaca_api_key, s.alpaca_secret_key)
    request = StockBarsRequest(
        symbol_or_symbols=symbol.upper(),
        timeframe=TimeFrame.Day,
        start=datetime.strptime(start_date, "%Y-%m-%d"),
        end=datetime.strptime(end_date, "%Y-%m-%d"),
    )
    bars = client.get_stock_bars(request)
    df = bars.df
    if isinstance(df.index, pd.MultiIndex):
        df = df.xs(symbol.upper(), level="symbol")
    df.index = pd.to_datetime(df.index, utc=True)
    return df[["open", "high", "low", "close", "volume"]].sort_index()


async def _fetch_via_yfinance(symbol: str, start_date: str, end_date: str) -> pd.DataFrame:
    ticker = yf.Ticker(symbol.upper())
    # yfinance end date is exclusive, so we don't need to adjust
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

    Returns a DataFrame with columns: open, high, low, close, volume
    indexed by UTC timestamp.
    """
    if _has_real_alpaca_keys():
        logger.info(f"Fetching {symbol} via Alpaca ({start_date} → {end_date})")
        df = await _fetch_via_alpaca(symbol, start_date, end_date)
    else:
        logger.info(f"Fetching {symbol} via Yahoo Finance ({start_date} → {end_date})")
        df = await _fetch_via_yfinance(symbol, start_date, end_date)

    if df.empty:
        raise ValueError(
            f"No data returned for {symbol} between {start_date} and {end_date}. "
            "Check the ticker symbol and date range."
        )

    return df


async def get_available_symbols() -> list[str]:
    return [
        "AAPL",   "MSFT",   "TSLA",   "NVDA",   "AMZN",
        "GOOGL",  "META",   "NFLX",   "AMD",    "INTC",
        "SPY",    "QQQ",    "DIA",    "IWM",
        "V",      "JPM",    "BAC",    "GS",
        "XOM",    "CVX",
        "BABA",   "UBER",   "COIN",   "PLTR",
        "GLD",    "SLV",
    ]
