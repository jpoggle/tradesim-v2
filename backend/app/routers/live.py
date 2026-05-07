"""
Live Trading Router
────────────────────
Endpoints for real-time paper trading.

GET  /api/live/status      → engine running status
GET  /api/live/account     → paper account balance & info
GET  /api/live/positions   → currently open positions
GET  /api/live/orders      → recent order history
GET  /api/live/stream      → Server-Sent Events stream (real-time updates)
POST /api/live/start       → start the live engine
POST /api/live/stop        → stop the live engine
POST /api/live/close-all   → close all open positions immediately
"""

import asyncio
import logging
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.services.live_engine import live_engine
from app.services.trading_service import (
    get_account_info, get_positions, get_recent_orders,
    is_market_open, close_position,
)

router = APIRouter(prefix="/api/live", tags=["live"])
logger = logging.getLogger(__name__)


class StartRequest(BaseModel):
    symbol:          str   = "AAPL"
    strategy:        str   = "sma_crossover"
    strategy_params: dict  = {}
    capital:         float = 10_000.0


@router.get("/status")
async def get_status():
    return live_engine.status()


@router.get("/account")
async def get_account():
    """
    Returns your live Alpaca paper account details.
    This is REAL data from your paper account — not simulated.
    """
    try:
        return get_account_info()
    except Exception as e:
        return {"error": str(e), "tip": "Check your ALPACA_API_KEY in .env"}


@router.get("/market")
async def get_market():
    try:
        return is_market_open()
    except Exception as e:
        return {"error": str(e)}


@router.get("/positions")
async def get_open_positions():
    try:
        return {"positions": get_positions()}
    except Exception as e:
        return {"positions": [], "error": str(e)}


@router.get("/orders")
async def get_orders():
    try:
        return {"orders": get_recent_orders(limit=20)}
    except Exception as e:
        return {"orders": [], "error": str(e)}


@router.get("/events")
async def get_event_log():
    """Returns the last 100 events — useful for reconnecting clients."""
    return {"events": live_engine.get_event_log()}


@router.post("/start")
async def start_engine(req: StartRequest):
    """
    Starts the live trading engine.
    The bot will run the selected strategy every 5 minutes during market hours.
    """
    live_engine.start(
        symbol=req.symbol,
        strategy_key=req.strategy,
        params=req.strategy_params,
        capital=req.capital,
    )
    return {"status": "started", "symbol": req.symbol, "strategy": req.strategy}


@router.post("/stop")
async def stop_engine():
    live_engine.stop()
    return {"status": "stopped"}


@router.post("/force-tick")
async def force_tick():
    """Run one strategy evaluation cycle immediately, without waiting for the next scheduled check."""
    if not live_engine.running:
        return {"status": "not_running"}
    import asyncio
    asyncio.create_task(live_engine._tick())
    return {"status": "tick_started"}


@router.post("/close-all")
async def close_all():
    """Emergency: close every open position immediately."""
    positions = get_positions()
    results = []
    for pos in positions:
        result = close_position(pos["symbol"], reason="Manual close-all from dashboard")
        results.append(result)
    return {"closed": results}


@router.get("/stream")
async def stream_events():
    """
    Server-Sent Events stream.
    The frontend connects here once and receives real-time updates
    as the engine runs — no polling needed.

    SSE = a one-way stream from server to browser.
    Each time the engine does something (places a trade, checks prices, etc.)
    it pushes an event here and the frontend updates instantly.
    """
    async def event_generator():
        queue = live_engine.subscribe()
        # Send a hello event immediately so the client knows it's connected
        yield "data: {\"type\":\"connected\",\"message\":\"Connected to TradeSim live stream\"}\n\n"
        try:
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=25.0)
                    yield msg
                except asyncio.TimeoutError:
                    # Heartbeat to keep connection alive
                    yield "data: {\"type\":\"heartbeat\"}\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            live_engine.unsubscribe(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control":               "no-cache",
            "X-Accel-Buffering":           "no",
            "Access-Control-Allow-Origin": "*",
        },
    )
