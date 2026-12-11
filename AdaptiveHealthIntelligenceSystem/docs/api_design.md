# API Design

Base URL: `http://127.0.0.1:8000`  
Swagger UI: `http://127.0.0.1:8000/docs`

## Service endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/` | Welcome message |
| GET | `/api/health` | Health check |
| GET | `/api/status` | App status |
| GET | `/api/model-info` | ML model status (always unconfigured) |

## Auth

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/token` | Login, returns JWT bearer token |

## Patients

| Method | Path | Description |
|---|---|---|
| POST | `/api/patients` | Create patient |
| GET | `/api/patients` | List patients (paginated) |
| GET | `/api/patients/{id}` | Get patient |
| PUT | `/api/patients/{id}` | Update patient |
| DELETE | `/api/patients/{id}` | Deactivate patient |

## Observations

| Method | Path | Description |
|---|---|---|
| POST | `/api/observations` | Create observation |
| GET | `/api/observations/{patient_id}` | List observations |
| GET | `/api/observations/{patient_id}/latest` | Latest observation |
| POST | `/api/observations/upload` | Upload CSV or JSON |

## Assessments

| Method | Path | Description |
|---|---|---|
| POST | `/api/assessments/start` | Start assessment |
| POST | `/api/assessments/{id}/answer` | Record answers |
| POST | `/api/assessments/{id}/measurement` | Record measurements |
| GET | `/api/assessments/{id}` | Get assessment |
| GET | `/api/assessments/patient/{patient_id}` | Patient's assessments |

## Safety

| Method | Path | Description |
|---|---|---|
| POST | `/api/safety/check` | Run safety check |
| GET | `/api/alerts` | List alerts |
| GET | `/api/alerts/{id}` | Get alert |
| POST | `/api/alerts/{id}/acknowledge` | Acknowledge alert |

## Monitoring

| Method | Path | Description |
|---|---|---|
| GET | `/api/monitoring/{patient_id}/trends` | Descriptive trends |
| POST | `/api/monitoring/{patient_id}/analyze` | Heuristic analysis |
