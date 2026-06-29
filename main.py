"""
AI Agent Platform — FastAPI application entry point.

Start with:
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""
from __future__ import annotations

import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.routes import router
from config import settings
from db import close_db
from memory.decay import run_decay_pass

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI Agent Platform",
    description="Full-featured conversational AI with multimodal input, adaptive persona, and multi-tier memory.",
    version="0.1.0",
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8081", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ────────────────────────────────────────────────────────────────────
app.include_router(router)

# ── Scheduler ─────────────────────────────────────────────────────────────────
_scheduler = AsyncIOScheduler()


@app.on_event("startup")
async def startup():
    logger.info("Starting AI Agent Platform...")

    # Pre-warm DB pool so first request doesn't time out
    try:
        from db import get_db
        await get_db()
        logger.info("Database pool ready")
    except Exception as e:
        logger.warning("DB pool could not be pre-warmed (will retry on first request): %s", e)

    _scheduler.add_job(
        _decay_job,
        "interval",
        hours=settings.decay_schedule_hours,
        id="ebbinghaus_decay",
    )
    _scheduler.start()
    logger.info("Decay scheduler started (every %dh)", settings.decay_schedule_hours)


@app.on_event("shutdown")
async def shutdown():
    _scheduler.shutdown(wait=False)
    await close_db()
    logger.info("Shutdown complete.")


async def _decay_job():
    count = await run_decay_pass()
    logger.info("Decay pass complete: %d nodes updated", count)


# ── Global error handler ──────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )
