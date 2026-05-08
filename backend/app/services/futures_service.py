"""
Futures Data Service
─────────────────────
Maps user-facing futures symbols (NQ, ES, YM, RTY, MNQ, MES) to:
  - yfinance tickers for price/bar data (NQ=F, ES=F, etc.)
  - Alpaca ETF proxies for live order execution (QQQ, SPY, DIA, IWM)

Alpaca paper accounts trade equities, not futures contracts directly.
We fetch signals from the actual futures price series, then execute on
the most liquid index ETF so the paper account mechanics work correctly.
"""

from __future__ import annotations

import asyncio
import logging
import pandas as pd
import yfinance as yf

logger = logging.getLogger(__name__)

FUTURES_MAP: dict[str, dict] = {
    "NQ":  {
        "yf_ticker":   "NQ=F",
        "exec_symbol": "QQQ",
        "name":        "Nasdaq 100 Futures",
        "description": "CME E-mini Nasdaq 100 — tracks the top 100 non-financial NASDAQ stocks",
    },
    "ES":  {
        "yf_ticker":   "ES=F",
        "exec_symbol": "SPY",
        "name":        "S&P 500 Futures",
        "description": "CME E-mini S&P 500 — the benchmark large-cap US index",
    },
    "YM":  {
        "yf_ticker":   "YM=F",
        "exec_symbol": "DIA",
        "name":        "Dow Jones Futures",
        "description": "CBOT E-mini Dow — tracks 30 blue-chip US companies",
    },
    "RTY": {
        "yf_ticker":   "RTY=F",
        "exec_symbol": "IWM",
        "name":        "Russell 2000 Futures",
        "description": "CME E-mini Russell 2000 — small-cap US equities benchmark",
    },
    "MNQ": {
        "yf_ticker":   "MNQ=F",
        "exec_symbol": "QQQ",
        "name":        "Micro Nasdaq Futures",
        "description": "Micro E-mini Nasdaq — 1/10th the size of NQ, lower margin requirement",
    },
    "MES": {
        "yf_ticker":   "MES=F",
        "exec_symbol": "SPY",
        "name":        "Micro S&P Futures",
        "description": "Micro E-mini S&P 500 — 1/10th the size of ES, ideal for smaller accounts",
    },
    "GC": {
        "yf_ticker":   "GC=F",
        "exec_symbol": "GLD",
        "name":        "Gold Futures",
        "description": "COMEX Gold futures — the benchmark precious metals contract",
    },
    "SI": {
        "yf_ticker":   "SI=F",
        "exec_symbol": "SLV",
        "name":        "Silver Futures",
        "description": "COMEX Silver futures — tracks the spot silver price",
    },
    "CL": {
        "yf_ticker":   "CL=F",
        "exec_symbol": "USO",
        "name":        "Crude Oil Futures",
        "description": "NYMEX WTI Crude Oil futures — the global oil price benchmark",
    },
}


def is_futures_symbol(symbol: str) -> bool:
    return symbol.upper() in FUTURES_MAP


def get_futures_info(symbol: str) -> dict | None:
    return FUTURES_MAP.get(symbol.upper())


def _fetch_intraday_sync(yf_ticker: str, lookback_bars: int) -> pd.DataFrame:
    ticker = yf.Ticker(yf_ticker)
    # 5 days of 5-min bars gives ~390 bars (enough for any indicator lookback)
    df = ticker.history(period="5d", interval="5m", prepost=False)
    if df.empty:
        raise ValueError(f"No intraday data returned for {yf_ticker}")
    df.columns = [c.lower() for c in df.columns]
    df = df[["open", "high", "low", "close", "volume"]].copy()
    df.index = pd.to_datetime(df.index, utc=True)
    df = df.sort_index().dropna()
    return df.tail(lookback_bars)


async def fetch_futures_intraday(symbol: str, lookback_bars: int = 80) -> pd.DataFrame:
    """Fetch recent 5-min OHLCV bars for a futures symbol via yfinance."""
    info = FUTURES_MAP.get(symbol.upper())
    if not info:
        raise ValueError(f"Unknown futures symbol: {symbol}")
    logger.info(f"Fetching intraday {info['yf_ticker']} ({lookback_bars} bars) via yfinance")
    return await asyncio.to_thread(_fetch_intraday_sync, info["yf_ticker"], lookback_bars)


def _fetch_historical_sync(yf_ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    ticker = yf.Ticker(yf_ticker)
    df = ticker.history(start=start_date, end=end_date, auto_adjust=True)
    if df.empty:
        raise ValueError(f"No historical data for {yf_ticker} between {start_date} and {end_date}")
    df.columns = [c.lower() for c in df.columns]
    df = df[["open", "high", "low", "close", "volume"]].copy()
    df.index = pd.to_datetime(df.index, utc=True)
    return df.sort_index()


async def fetch_futures_historical(symbol: str, start_date: str, end_date: str) -> pd.DataFrame:
    """Fetch daily OHLCV bars for a futures symbol for backtesting."""
    info = FUTURES_MAP.get(symbol.upper())
    if not info:
        raise ValueError(f"Unknown futures symbol: {symbol}")
    logger.info(f"Fetching historical {info['yf_ticker']} ({start_date}→{end_date}) via yfinance")
    return await asyncio.to_thread(_fetch_historical_sync, info["yf_ticker"], start_date, end_date)
