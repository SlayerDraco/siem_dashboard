"""
SIEM Platform - FastAPI Backend
Main application entry point
"""
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from api.auth import router as auth_router
from api.logs import router as logs_router
from api.alerts import router as alerts_router
from api.search import router as search_router
from api.websocket import router as ws_router
from api.simulation import router as sim_router
from api.stats import router as stats_router
from core.config import settings
from core.elasticsearch import init_elasticsearch
from core.redis import init_redis
from processing.worker import LogWorker

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

worker: LogWorker | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifecycle"""
    global worker

    logger.info("Initializing SIEM platform...")

    # Initialize connections
    await init_elasticsearch()
    await init_redis()

    # Start background log processing worker
    worker = LogWorker()
    asyncio.create_task(worker.run())

    logger.info("SIEM platform ready")
    yield

    # Cleanup
    if worker:
        await worker.stop()
    logger.info("SIEM platform shut down")


app = FastAPI(
    title="SIEM Platform API",
    description="Enterprise Security Information and Event Management System",
    version="1.0.0",
    lifespan=lifespan,
)

# Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Routers
app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(logs_router, prefix="/api/logs", tags=["Logs"])
app.include_router(alerts_router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(search_router, prefix="/api/search", tags=["Search"])
app.include_router(ws_router, prefix="/ws", tags=["WebSocket"])
app.include_router(sim_router, prefix="/api/simulation", tags=["Simulation"])
app.include_router(stats_router, prefix="/api/stats", tags=["Statistics"])


@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "siem-backend"}
