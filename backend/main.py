import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.simulation import router as simulation_router
from app.routers.live import router as live_router
from app.config import get_settings

settings = get_settings()
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="TradeSim API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(simulation_router)
app.include_router(live_router)


@app.get("/health")
async def health():
    return {"status": "ok", "version": "2.0.0"}

logger.info("TradeSim v2 backend ready. Docs: http://localhost:8000/docs")
