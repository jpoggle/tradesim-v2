"""
Simulation Router
──────────────────
API endpoints for running backtests and fetching strategy metadata.

ENDPOINTS:
  GET  /api/strategies          → list all available strategies + their params
  GET  /api/symbols             → list of available ticker symbols
  POST /api/simulate            → run a backtest, return full chart data
"""

import logging
import pandas as pd
from fastapi import APIRouter, HTTPException

from app.models.trade import SimulationRequest, SimulationResult, OHLCV
from app.services.alpaca_service import fetch_historical_bars, get_available_symbols
from app.strategies import STRATEGY_REGISTRY, STRATEGY_META

router = APIRouter(prefix="/api", tags=["simulation"])
logger = logging.getLogger(__name__)


@router.get("/strategies")
async def list_strategies():
    """Returns metadata for all available strategies — used to populate the UI."""
    return {"strategies": STRATEGY_META}


@router.get("/symbols")
async def list_symbols():
    """Returns the curated list of tradable symbols."""
    return {"symbols": await get_available_symbols()}


@router.get("/futures")
async def get_futures():
    """Returns delayed price data for major index futures via Yahoo Finance."""
    import asyncio
    import yfinance as yf

    configs = [
        ("NQ=F",  "NQ",  "Nasdaq 100"),
        ("ES=F",  "ES",  "S&P 500"),
        ("YM=F",  "YM",  "Dow Jones"),
        ("RTY=F", "RTY", "Russell 2000"),
    ]

    def _fetch(ticker_sym: str, key: str, name: str):
        try:
            ticker = yf.Ticker(ticker_sym)
            df = ticker.history(period="5d", interval="1d")
            if df.empty or len(df) < 2:
                return None
            df = df.dropna(subset=["Close"])
            price = float(df["Close"].iloc[-1])
            prev  = float(df["Close"].iloc[-2])
            change     = price - prev
            change_pct = (change / prev * 100) if prev else 0.0
            return {
                "key":        key,
                "name":       name,
                "ticker":     ticker_sym,
                "price":      round(price, 2),
                "change":     round(change, 2),
                "change_pct": round(change_pct, 2),
            }
        except Exception as e:
            logger.error(f"Futures fetch error {ticker_sym}: {e}")
            return None

    tasks = [asyncio.to_thread(_fetch, sym, key, name) for sym, key, name in configs]
    results = await asyncio.gather(*tasks)
    return {"futures": [r for r in results if r is not None]}


@router.get("/news")
async def get_news(symbol: str = "AAPL", limit: int = 10):
    """Fetch recent news articles with sentiment for a given symbol."""
    from app.services.news_service import fetch_news
    try:
        articles = await fetch_news(symbol, min(limit, 20))
        return {"symbol": symbol.upper(), "articles": articles}
    except Exception as e:
        logger.error(f"News fetch error: {e}")
        return {"symbol": symbol.upper(), "articles": [], "error": str(e)}


@router.post("/simulate", response_model=SimulationResult)
async def run_simulation(req: SimulationRequest):
    """
    Core endpoint: fetches historical data, runs the chosen strategy, returns everything
    the chart needs: candles, signals, indicator series, and performance metrics.
    """
    # 1. Validate strategy
    strategy_class = STRATEGY_REGISTRY.get(req.strategy)
    if not strategy_class:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown strategy '{req.strategy}'. Available: {list(STRATEGY_REGISTRY.keys())}",
        )

    # 2. Fetch historical data from Alpaca
    logger.info(f"Fetching {req.symbol} from {req.start_date} to {req.end_date}")
    try:
        df = await fetch_historical_bars(req.symbol, req.start_date, req.end_date)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Alpaca fetch error: {e}")
        raise HTTPException(
            status_code=502,
            detail=(
                "Could not fetch market data. "
                "Check your ALPACA_API_KEY in .env or try a different date range."
            ),
        )

    # 3. Run strategy
    strategy = strategy_class(params=req.strategy_params)
    result   = strategy.run(
        df,
        starting_capital=req.starting_capital,
        stop_loss_pct=req.stop_loss_pct,
        position_size_pct=req.position_size_pct,
    )

    # 4. Convert DataFrame rows to OHLCV models for the chart
    candles = []
    for ts, row in df.iterrows():
        candles.append(OHLCV(
            time=int(pd.Timestamp(ts).timestamp()),
            open=round(float(row["open"]), 2),
            high=round(float(row["high"]), 2),
            low=round(float(row["low"]), 2),
            close=round(float(row["close"]), 2),
            volume=float(row["volume"]),
        ))

    return SimulationResult(
        symbol=req.symbol.upper(),
        strategy_name=req.strategy,
        strategy_display_name=result.display_name,
        candles=candles,
        signals=result.signals,
        indicators=result.indicators,
        metrics=result.metrics,
        explanation=result.explanation,
    )


@router.get("/sessions")
async def get_sessions():
    from zoneinfo import ZoneInfo
    from datetime import datetime, timezone as tz_

    now_utc = datetime.now(tz_.utc)

    def check_equity(tz_name, open_h, open_m, close_h, close_m):
        local = now_utc.astimezone(ZoneInfo(tz_name))
        if local.weekday() >= 5:
            return False, local.strftime("%H:%M"), local.tzname()
        now_m = local.hour * 60 + local.minute
        is_open = (open_h * 60 + open_m) <= now_m < (close_h * 60 + close_m)
        return is_open, local.strftime("%H:%M"), local.tzname()

    def check_futures():
        et = now_utc.astimezone(ZoneInfo("America/New_York"))
        wd = et.weekday()
        if wd == 5: return False
        if wd == 6 and et.hour < 18: return False
        if wd == 4 and et.hour >= 17: return False
        if et.hour == 17: return False
        return True

    rows = [
        ("sydney",   "Sydney",   "Australia/Sydney",  10, 0,  16, 0),
        ("tokyo",    "Tokyo",    "Asia/Tokyo",          9, 0,  15, 30),
        ("london",   "London",   "Europe/London",       8, 0,  16, 30),
        ("new_york", "New York", "America/New_York",    9, 30, 16, 0),
    ]
    sessions = []
    for key, name, tz_name, oh, om, ch, cm in rows:
        is_open, local_time, tzname = check_equity(tz_name, oh, om, ch, cm)
        sessions.append({"key": key, "name": name, "is_open": is_open,
                         "local_time": local_time, "tz": tzname})

    et_now = now_utc.astimezone(ZoneInfo("America/New_York"))
    sessions.append({
        "key": "futures", "name": "Futures",
        "is_open": check_futures(),
        "local_time": et_now.strftime("%H:%M"), "tz": "ET",
    })

    return {"sessions": sessions}
