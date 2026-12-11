from __future__ import annotations

from fastapi import APIRouter

from ..config import settings

router = APIRouter()


@router.get("/")
def root():
    return {"message": "Welcome to Amaha — Adaptive Health Intelligence", "version": settings.APP_VERSION}


@router.get("/api/health")
def health():
    return {"status": "ok", "environment": settings.ENVIRONMENT}


@router.get("/api/status")
def status():
    return {
        "status": "running",
        "app": "Amaha",
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
    }


@router.get("/api/model-info")
def model_info():
    return {
        "model_configured": False,
        "note": (
            "No ML model is configured. "
            "This is a research scaffold; predictions and diagnoses are not available."
        ),
    }
