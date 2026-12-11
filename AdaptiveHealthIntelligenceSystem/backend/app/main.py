from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from .config import settings
from .database import create_tables
from .api import health, patients, observations, assessments, safety, monitoring, auth, chat, ml_insights

FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Amaha - Adaptive Health Intelligence for Rural Communities. Not a clinical device.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

from fastapi import Request

@app.middleware("http")
async def add_bypass_header(request: Request, call_next):
    response = await call_next(request)
    response.headers["bypass-tunnel-reminder"] = "true"
    return response

app.include_router(health.router)
app.include_router(patients.router)
app.include_router(observations.router)
app.include_router(assessments.router)
app.include_router(safety.router)
app.include_router(monitoring.router)
app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(ml_insights.router)

# Serve frontend static files
if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

@app.get("/app", include_in_schema=False)
def serve_frontend():
    index = FRONTEND_DIR / "index.html"
    return FileResponse(str(index), media_type="text/html; charset=utf-8")

@app.get("/", include_in_schema=False)
def serve_root():
    index = FRONTEND_DIR / "index.html"
    return FileResponse(str(index), media_type="text/html; charset=utf-8")
