from __future__ import annotations

import json
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "Amaha"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"

    DATABASE_URL: str = "sqlite:///./adaptive_health.db"

    CORS_ALLOWED_ORIGINS: str = '["http://localhost:3000","http://127.0.0.1:3000"]'

    MAX_FUTURE_SKEW_SECONDS: int = 300
    MAX_UPLOAD_BYTES: int = 1_048_576
    MAX_UPLOAD_RECORDS: int = 500

    SAFETY_RULES: str = "[]"

    WEATHER_PROVIDER: str = "open-meteo"
    WEATHER_BASE_URL: str = "https://api.open-meteo.com/v1/forecast"
    WEATHER_TIMEOUT_SECONDS: int = 10
    WEATHER_API_KEY: str = ""

    SESSION_LIFETIME_MINUTES: int = 480

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    GEMINI_API_KEY: str = ""

    # JWT / Auth
    SECRET_KEY: str = "change-me-in-production-use-a-long-random-string"
    ALGORITHM: str = "HS256"

    @property
    def cors_origins(self) -> List[str]:
        try:
            return json.loads(self.CORS_ALLOWED_ORIGINS)
        except Exception:
            return []

    @property
    def safety_rules_list(self) -> list:
        try:
            return json.loads(self.SAFETY_RULES)
        except Exception:
            return []


settings = Settings()
