# Amaha � Adaptive Health Intelligence System

Research project: **An Adaptive Multimodal AI Health Assistant for Rural
Communities: A Safety-Constrained, Uncertainty-Aware and Personalized Health
Monitoring Framework.**

## Research problem and objectives

Rural communities can face barriers to timely, continuous health information
and monitoring. This project proposes to study whether an adaptive,
multimodal, uncertainty-aware assistant can support monitoring while
respecting safety, privacy, and connectivity constraints. These are research
aims, not established outcomes or clinical claims.

Proposed novelty includes reliability-aware use of multiple modalities,
adaptive information acquisition, independent safety screening, explicit
uncertainty handling, and privacy-conscious personalized monitoring. Stage 2
implements backend foundations only: no multimodal analysis, learned
prediction, diagnosis, treatment recommendation, or wearable integration.

## Architecture and technology

The proposed system flow is Android Kotlin/Jetpack Compose client → FastAPI
backend → data validation/quality → independent safety screening → adaptive
information acquisition → reliability-aware multimodal analysis →
personalized monitoring → assessment/explanations/alerts. The Android app,
clinical logic, and ML analysis are not implemented.

- Backend: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.x, SQLite.
- Android planned: Kotlin, Jetpack Compose, Material 3, MVVM, Navigation
  Compose.
- ML planned: no model or dataset is configured.

See [docs/architecture.md](docs/architecture.md) and
[docs/development_roadmap.md](docs/development_roadmap.md).

## Project structure

```text
android/                 Android Studio generation instructions only
backend/app/api/         REST endpoint routers
backend/app/models/      SQLAlchemy entities and UTC timestamp type
backend/app/schemas/     Request/response validation
backend/app/services/    Patient, observation, assessment, quality, safety, monitoring logic
backend/tests/           Temporary-database API and migration tests
docs/                    Architecture, API, database, roadmap
ml/                      Future-work placeholders; no model/data
datasets/                Reserved for approved, documented datasets
scripts/                 PowerShell setup and local backend launcher
```

## Installation and start

The workspace virtual environment uses Python 3.13.7. From the project root
in PowerShell:

```powershell
.\scripts\setup.ps1
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
python -m pip install -r requirements-dev.txt
python -m uvicorn backend.app.main:app --reload --no-access-log
```

Alternatively start using `.\scripts\run_backend.ps1`. The service binds to
`127.0.0.1:8000`; health-data APIs reject non-loopback clients. Do not expose
the server publicly or use it for real health data. Swagger UI is at
`http://127.0.0.1:8000/docs`.

The default database is `adaptive_health.db`, ignored by Git. Startup applies
a data-preserving migration from the Stage 1 schema and creates missing
tables. No patient records are seeded.

## Implemented APIs

Service: `GET /`, `GET /api/health`, `GET /api/status`, `GET /api/model-info`.
The model endpoint reports no model configured.

Patient management: `POST /api/patients`, paginated `GET /api/patients`,
`GET/PUT/DELETE /api/patients/{patient_id}`. Deletion deactivates the record
and preserves its history.

Observations: `POST /api/observations`, `GET /api/observations/{patient_id}`,
`GET /api/observations/{patient_id}/latest`, and CSV/JSON multipart import at
`POST /api/observations/upload`.

Assessments: `POST /api/assessments/start`,
`POST /api/assessments/{id}/answer`,
`POST /api/assessments/{id}/measurement`,
`GET /api/assessments/{id}`, and
`GET /api/assessments/patient/{patient_id}`. The conservative placeholder
starts in `ACQUIRE` until input is recorded, then reports `ASSESS`; there is
no AI or information-gain algorithm.

Safety: `POST /api/safety/check`, `GET /api/alerts`,
`GET /api/alerts/{id}`, and `POST /api/alerts/{id}/acknowledge`. No reviewed
safety rules are configured by default; the service clearly reports this.
When explicitly configured and marked reviewed, matching rules create an
alert and interrupt a linked assessment. This is not a clinically validated
emergency screen.

Monitoring: `GET /api/monitoring/{patient_id}/trends` and
`POST /api/monitoring/{patient_id}/analyze` return timestamped descriptive
summaries only. They do not diagnose or calculate a personalized baseline.
Full route and data details are in [backend/README.md](backend/README.md)
and [docs/api_design.md](docs/api_design.md).

## Configuration and security

Copy `.env.example` to `.env`. Configure `DATABASE_URL`,
`CORS_ALLOWED_ORIGINS`, and optional technical freshness/upload limits. No
secrets are required. Production mode is deliberately rejected until
authentication and authorization are implemented. CORS is not access
control.

No HTTPS, encryption-at-rest, authentication, authorization, consent
workflow, audit trail, or health-data retention/deletion governance is
implemented. Disable Uvicorn access logs to avoid logging identifiers in
request paths. Do not use real health records or expose APIs publicly.

This is a research software scaffold, **not a clinically validated medical
device**. It does not claim diagnosis, treatment recommendation, clinical
accuracy, medical approval, or real wearable integration. No fake data,
predictions, model, or evaluation results are included.

## Tests and quality

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests -q
.\.venv\Scripts\python.exe -m ruff check backend ml
.\.venv\Scripts\python.exe -m black --check backend ml
```

Tests use temporary SQLite databases, separate from the development database.

## Roadmap

Stage 1 created the project layout and service skeleton. Stage 2 implemented
local backend APIs, models, validation, safety configuration foundation, and
tests. Stage 3 implemented the native Android Compose application with real
Stage 2 Retrofit integration, Room caching, DataStore preferences, Hilt,
MVVM navigation, privacy/disclaimer screens, and honest unavailable states.
Stage 4 implemented deterministic quality, reliability, uncertainty, adaptive-
acquisition, personalization, risk-support, monitoring, model-registry, and
offline evaluation modules. These are heuristic research services, not trained
clinical models. Stage 5 added wearable/environmental integration and Android
Health Connect read scaffolding. Stage 6 added bearer authentication, password
hashing, patient ownership foundation, and encrypted Android token storage.
Stage 7 executed reproducible synthetic fixed/adaptive evaluation and generated
measured software-behavior metrics, charts, and reports. Stage 8 prepared an
implementation-grounded IEEE-style manuscript, verified literature entries,
tables, and publication-ready figures. No clinical validation, real-world
dataset study, human-subject study, or journal submission was performed. No
Stage 9 work has started.