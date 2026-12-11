# Architecture

## System flow

```
Android Client (Kotlin/Jetpack Compose)
    ↓ HTTPS (planned)
FastAPI Backend (Python 3.12)
    ↓
Data Validation / Quality Scoring (Pydantic v2 + heuristic)
    ↓
Safety Screening (rule-based, configurable)
    ↓
Adaptive Information Acquisition (placeholder — no AI)
    ↓
Reliability-Aware Analysis (heuristic)
    ↓
Personalised Monitoring (descriptive statistics)
    ↓
Assessment / Explanations / Alerts → SQLite (SQLAlchemy 2.x)
```

## Backend layers

| Layer | File(s) | Responsibility |
|---|---|---|
| Config | `app/config.py` | Settings from `.env` via pydantic-settings |
| DB | `app/database.py` | SQLAlchemy engine, session factory, table creation |
| Models | `app/models/` | SQLAlchemy ORM entities |
| Schemas | `app/schemas/` | Pydantic v2 request/response validation |
| Services | `app/services/` | Business logic |
| API | `app/api/` | FastAPI routers |
| Entry point | `app/main.py` | App factory, middleware, router registration |

## Security notes

- No HTTPS in development. Do not expose publicly.
- Bearer token auth via JWT (python-jose + passlib/bcrypt).
- No encryption at rest.
- No consent workflow, audit trail, or data retention governance.
- Production mode is not supported until full auth is implemented.
