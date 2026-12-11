import requests, json
from datetime import datetime, timedelta, timezone

base = "http://127.0.0.1:8000"

# Login
tok = requests.post(f"{base}/api/auth/token", data={"username":"testuser","password":"test123"}).json()["access_token"]
h = {"Authorization": f"Bearer {tok}", "bypass-tunnel-reminder": "true"}

# Get patient
pid = requests.get(f"{base}/api/patients", headers=h).json()["items"][0]["id"]
print(f"Patient ID: {pid}")

# Seed 14 days of vitals
hr   = [72,74,73,76,78,77,80,82,81,84,86,85,88,90]
spo2 = [98,98,97,98,99,98,97,98,98,97,96,97,98,97]
temp = [36.4,36.5,36.6,36.4,36.7,36.5,36.8,36.6,37.0,36.9,37.1,36.8,36.7,36.6]
bp   = [118,120,119,122,121,118,124,122,125,123,127,126,124,122]

now = datetime.now(timezone.utc)
added = 0
for i in range(14):
    t = (now - timedelta(days=13-i)).strftime("%Y-%m-%dT%H:%M:%S")
    for otype, val, unit in [("heart_rate",hr[i],"bpm"),("oxygen_saturation",spo2[i],"%"),("temperature",temp[i],"C"),("blood_pressure_systolic",bp[i],"mmHg")]:
        r = requests.post(f"{base}/api/observations", json={"patient_id":pid,"observation_type":otype,"value":val,"unit":unit,"source":"wearable","recorded_at":t}, headers=h)
        if r.status_code == 201:
            added += 1
print(f"Added {added} observations")

# Test ML dashboard
ml = requests.get(f"{base}/api/ml/dashboard/{pid}", headers=h)
print(f"ML status: {ml.status_code}")
if ml.status_code == 200:
    d = ml.json()
    hs = d["health_score"]
    print(f"\n=== GRU Health Score ===")
    print(f"Score     : {hs['score']}/100")
    print(f"Risk      : {hs['risk_label']}")
    print(f"Trend     : {hs['trend']}")
    print(f"Confidence: {hs['confidence']}")
    print(f"\n=== LSTM Anomaly Detection ===")
    for vt, res in d["anomalies"].items():
        print(f"  {vt}: risk={res['risk_level']}, anomalies={len(res['anomalies'])}, next={res['predicted_next']}")
    if d.get("symptom_patterns"):
        sp = d["symptom_patterns"]
        print(f"\n=== RNN Symptom Patterns ===")
        print(f"  Primary: {sp['primary']}")
        print(f"  Suggestion: {sp['suggestion'][:100]}")
    print("\nALL ML PREDICTIONS WORKING!")
else:
    print(f"ERROR: {ml.text[:500]}")
