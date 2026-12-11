from __future__ import annotations

import datetime


def test_root(client):
    r = client.get("/")
    assert r.status_code == 200
    assert "Welcome" in r.json()["message"]


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_status(client):
    r = client.get("/api/status")
    assert r.status_code == 200
    assert r.json()["status"] == "running"


def test_model_info(client):
    r = client.get("/api/model-info")
    assert r.status_code == 200
    assert r.json()["model_configured"] is False


def test_create_and_get_patient(client):
    r = client.post("/api/patients", json={"name": "Alice", "age": 35, "sex": "female"})
    assert r.status_code == 201
    patient = r.json()
    assert patient["name"] == "Alice"
    pid = patient["id"]

    r2 = client.get(f"/api/patients/{pid}")
    assert r2.status_code == 200
    assert r2.json()["id"] == pid


def test_list_patients(client):
    client.post("/api/patients", json={"name": "Bob", "age": 40})
    r = client.get("/api/patients")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    assert isinstance(data["items"], list)


def test_update_patient(client):
    r = client.post("/api/patients", json={"name": "Carol", "age": 50})
    pid = r.json()["id"]
    r2 = client.put(f"/api/patients/{pid}", json={"age": 51})
    assert r2.status_code == 200
    assert r2.json()["age"] == 51


def test_delete_patient(client):
    r = client.post("/api/patients", json={"name": "Dave"})
    pid = r.json()["id"]
    r2 = client.delete(f"/api/patients/{pid}")
    assert r2.status_code == 200
    assert r2.json()["is_active"] is False


def test_create_and_get_observation(client):
    p = client.post("/api/patients", json={"name": "Eve"}).json()
    pid = p["id"]
    obs_data = {
        "patient_id": pid,
        "observation_type": "heart_rate",
        "value": 72.0,
        "unit": "bpm",
        "recorded_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }
    r = client.post("/api/observations", json=obs_data)
    assert r.status_code == 201
    obs = r.json()
    assert obs["observation_type"] == "heart_rate"

    r2 = client.get(f"/api/observations/{pid}")
    assert r2.status_code == 200
    assert len(r2.json()) >= 1

    r3 = client.get(f"/api/observations/{pid}/latest")
    assert r3.status_code == 200


def test_assessment_flow(client):
    p = client.post("/api/patients", json={"name": "Frank"}).json()
    pid = p["id"]

    r = client.post("/api/assessments/start", json={"patient_id": pid})
    assert r.status_code == 201
    assessment = r.json()
    aid = assessment["id"]
    assert assessment["status"] == "ACQUIRE"

    r2 = client.post(f"/api/assessments/{aid}/answer", json={"answers": {"pain_level": "3"}})
    assert r2.status_code == 200
    assert r2.json()["status"] == "ASSESS"

    r3 = client.post(
        f"/api/assessments/{aid}/measurement",
        json={"measurements": [{"type": "temperature", "value": 37.1}]},
    )
    assert r3.status_code == 200

    r4 = client.get(f"/api/assessments/{aid}")
    assert r4.status_code == 200

    r5 = client.get(f"/api/assessments/patient/{pid}")
    assert r5.status_code == 200
    assert len(r5.json()) >= 1


def test_safety_check_no_rules(client):
    r = client.post("/api/safety/check", json={"data": {"heart_rate": 200}})
    assert r.status_code == 200
    assert r.json() == []


def test_alerts_empty(client):
    r = client.get("/api/alerts")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_monitoring_trends(client):
    p = client.post("/api/patients", json={"name": "Grace"}).json()
    pid = p["id"]
    for v in [70, 75, 80]:
        client.post(
            "/api/observations",
            json={
                "patient_id": pid,
                "observation_type": "heart_rate",
                "value": v,
                "unit": "bpm",
                "recorded_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            },
        )
    r = client.get(f"/api/monitoring/{pid}/trends")
    assert r.status_code == 200
    assert "trends" in r.json()


def test_monitoring_analyze(client):
    p = client.post("/api/patients", json={"name": "Hank"}).json()
    pid = p["id"]
    r = client.post(f"/api/monitoring/{pid}/analyze")
    assert r.status_code == 200
    assert "summary" in r.json()


def test_auth_register_and_login(client):
    r = client.post("/api/auth/register", json={"username": "testuser", "password": "secret123"})
    assert r.status_code == 201
    assert r.json()["username"] == "testuser"

    r2 = client.post(
        "/api/auth/token",
        data={"username": "testuser", "password": "secret123"},
    )
    assert r2.status_code == 200
    assert "access_token" in r2.json()


def test_auth_bad_password(client):
    client.post("/api/auth/register", json={"username": "user2", "password": "password1"})
    r = client.post("/api/auth/token", data={"username": "user2", "password": "wrong"})
    assert r.status_code == 401
