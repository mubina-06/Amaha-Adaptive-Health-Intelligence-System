"""
health_score_rnn.py
===================
Health Score Prediction using a pure-NumPy GRU (Gated Recurrent Unit).

A GRU is simpler than an LSTM (2 gates instead of 4) but equally powerful
for short sequences — ideal for predicting a composite health score from
the last few multi-variate vital readings.

Inputs (per time step):
  - heart_rate        (normalised)
  - temperature       (normalised)
  - oxygen_saturation (normalised)
  - blood_pressure    (normalised systolic)

Output:
  - health_score  0–100  (100 = perfect)

The scoring rubric used to generate training labels is based on
WHO / AHA clinical reference ranges.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

import numpy as np

WEIGHTS_DIR = Path(__file__).parent / "weights"
WEIGHTS_DIR.mkdir(exist_ok=True)

INPUT_DIM  = 4    # hr, temp, spo2, bp
HIDDEN     = 24   # GRU hidden units
LR         = 0.004
EPOCHS     = 8      # fast for API use
SEQ_LEN    = 4    # number of time steps in one training example

# ── Reference ranges used for rule-based label generation ──
RANGES = {
    "heart_rate":              (60,  100),   # normal bpm
    "temperature":             (36.1, 37.2), # normal °C
    "oxygen_saturation":       (95,  100),   # normal %
    "blood_pressure_systolic": (90,  130),   # normal mmHg
}


# ─────────────────────────────────────────────
# GRU CELL  (pure NumPy)
# ─────────────────────────────────────────────

class GRUCell:

    def __init__(self, input_dim: int = INPUT_DIM, hidden: int = HIDDEN):
        self.D = input_dim
        self.H = hidden
        s = 0.08
        sz = (self.H, self.D + self.H)
        self.Wz = np.random.randn(*sz).astype(np.float64) * s
        self.Wr = np.random.randn(*sz).astype(np.float64) * s
        self.Wh = np.random.randn(*sz).astype(np.float64) * s
        self.bz = np.zeros((self.H, 1), dtype=np.float64)
        self.br = np.zeros((self.H, 1), dtype=np.float64)
        self.bh = np.zeros((self.H, 1), dtype=np.float64)
        # output
        self.Wy = np.random.randn(1, self.H).astype(np.float64) * s
        self.by = np.zeros((1, 1), dtype=np.float64)

    @staticmethod
    def _sig(x):  return 1.0 / (1.0 + np.exp(-np.clip(x, -30, 30)))
    @staticmethod
    def _tanh(x): return np.tanh(np.clip(x, -30, 30))

    def forward(self, x_seq: np.ndarray) -> tuple[float, list]:
        """
        x_seq: (seq_len, input_dim)  already normalised
        returns (score_0_to_100, cache)
        """
        h = np.zeros((self.H, 1), dtype=np.float64)
        cache = []
        for t in range(len(x_seq)):
            x  = x_seq[t].reshape(-1, 1)         # (D,1)
            xh = np.vstack([x, h])               # (D+H,1)
            z  = self._sig( self.Wz @ xh + self.bz )
            r  = self._sig( self.Wr @ xh + self.br )
            xr = np.vstack([x, r * h])
            g  = self._tanh(self.Wh @ xr + self.bh)
            h_ = (1 - z) * h + z * g
            cache.append(dict(x=x,h=h,xh=xh,z=z,r=r,xr=xr,g=g,h_=h_))
            h = h_
        raw = float((self.Wy @ h + self.by).flat[0])
        # sigmoid → 0-100
        score = 100.0 * self._sig(np.array([[raw]]))[0, 0]
        return score, cache

    def backward(self, x_seq: np.ndarray, target_score: float,
                 cache: list) -> float:
        h_last = cache[-1]['h_']
        raw    = float((self.Wy @ h_last + self.by).flat[0])
        pred   = float(self._sig(np.array([[raw]]))[0, 0])  # 0-1
        t_norm = target_score / 100.0

        loss   = (pred - t_norm) ** 2
        d_pred = 2.0 * (pred - t_norm) * pred * (1.0 - pred)   # through sigmoid

        dWy = np.array([[d_pred]]) @ h_last.T
        dby = np.array([[d_pred]])
        dh  = self.Wy.T * d_pred

        dWz = np.zeros_like(self.Wz); dbz = np.zeros_like(self.bz)
        dWr = np.zeros_like(self.Wr); dbr = np.zeros_like(self.br)
        dWh = np.zeros_like(self.Wh); dbh = np.zeros_like(self.bh)

        for t in reversed(range(len(x_seq))):
            ca  = cache[t]
            dh_ = dh
            dg  = dh_ * ca['z'] * (1 - ca['g']**2)
            dz  = dh_ * (ca['g'] - ca['h']) * ca['z'] * (1 - ca['z'])
            dh_prev = dh_ * (1 - ca['z'])

            dWz += dz @ ca['xh'].T;  dbz += dz
            dWh += dg @ ca['xr'].T;  dbh += dg

            dxr = self.Wh.T @ dg
            dr  = dxr[self.D:] * ca['h'] * ca['r'] * (1 - ca['r'])
            dh_prev += dxr[self.D:] * ca['r'] + (self.Wz.T @ dz)[self.D:]

            dWr += dr @ ca['xh'].T;  dbr += dr
            dh = dh_prev

        for d in [dWz, dWr, dWh, dWy]:
            np.clip(d, -5, 5, out=d)

        self.Wz -= LR * dWz;  self.bz -= LR * dbz
        self.Wr -= LR * dWr;  self.br -= LR * dbr
        self.Wh -= LR * dWh;  self.bh -= LR * dbh
        self.Wy -= LR * dWy;  self.by -= LR * dby

        return loss


# ─────────────────────────────────────────────
# RULE-BASED LABEL GENERATION
# ─────────────────────────────────────────────

def _vital_score(vital_type: str, value: float) -> float:
    """Return 0-100 sub-score for one vital reading."""
    if vital_type not in RANGES:
        return 75.0
    lo, hi = RANGES[vital_type]
    if lo <= value <= hi:
        return 100.0
    mid = (lo + hi) / 2.0
    span = (hi - lo) / 2.0
    dist = abs(value - mid) - span
    penalty = min(dist / span * 50, 50)
    return max(100.0 - penalty, 20.0)


def compute_label(reading: dict[str, float]) -> float:
    """Composite 0-100 label from one multi-vital reading."""
    scores = [_vital_score(k, v) for k, v in reading.items() if v is not None]
    return float(np.mean(scores)) if scores else 75.0


# ─────────────────────────────────────────────
# HEALTH SCORE PREDICTOR
# ─────────────────────────────────────────────

class HealthScorePredictor:

    # Normalisation constants (typical human vital ranges)
    _MU    = np.array([75.0, 36.6, 97.5, 115.0], dtype=np.float64)
    _SIGMA = np.array([15.0,  0.6,  2.5,  15.0], dtype=np.float64)

    def __init__(self, patient_id: str):
        self.patient_id = patient_id
        self.cell = GRUCell(INPUT_DIM, HIDDEN)
        self._load()

    def _path(self): return WEIGHTS_DIR / f"health_score_{self.patient_id}.npz"

    def _save(self):
        np.savez(self._path(),
            Wz=self.cell.Wz, Wr=self.cell.Wr, Wh=self.cell.Wh,
            bz=self.cell.bz, br=self.cell.br, bh=self.cell.bh,
            Wy=self.cell.Wy, by=self.cell.by)

    def _load(self):
        p = self._path()
        if not p.exists(): return
        try:
            d = np.load(p)
            self.cell.Wz=d['Wz']; self.cell.Wr=d['Wr']; self.cell.Wh=d['Wh']
            self.cell.bz=d['bz']; self.cell.br=d['br']; self.cell.bh=d['bh']
            self.cell.Wy=d['Wy']; self.cell.by=d['by']
        except Exception: pass

    def _normalise(self, readings: list[dict]) -> np.ndarray:
        rows = []
        for r in readings:
            hr   = r.get("heart_rate")        or self._MU[0]
            temp = r.get("temperature")       or self._MU[1]
            spo2 = r.get("oxygen_saturation") or self._MU[2]
            bp   = r.get("blood_pressure_systolic") or self._MU[3]
            rows.append([hr, temp, spo2, bp])
        arr = (np.array(rows, dtype=np.float64) - self._MU) / self._SIGMA
        return arr

    def fit(self, readings: list[dict]) -> float:
        if len(readings) < SEQ_LEN + 1: return 0.0
        norm = self._normalise(readings)
        labels = [compute_label(r) for r in readings]
        last_loss = 0.0
        for _ in range(EPOCHS):
            for i in range(len(readings) - SEQ_LEN):
                seq = norm[i:i+SEQ_LEN]
                tgt = labels[i + SEQ_LEN]
                _, cache = self.cell.forward(seq)
                last_loss = self.cell.backward(seq, tgt, cache)
        self._save()
        return last_loss

    def predict(self, readings: list[dict]) -> dict:
        if len(readings) < SEQ_LEN:
            label = compute_label(readings[-1]) if readings else 75.0
            return {"score": round(label, 1), "confidence": "low",
                    "trend": "stable", "label_based": True}
        norm = self._normalise(readings)
        seq  = norm[-SEQ_LEN:]
        score, _ = self.cell.forward(seq)
        # Trend: compare predicted score vs rule-based label of last reading
        rule_label = compute_label(readings[-1])
        diff = score - rule_label
        trend = "improving" if diff > 3 else ("declining" if diff < -3 else "stable")
        confidence = "high" if len(readings) >= 10 else ("medium" if len(readings) >= 5 else "low")
        return {
            "score": round(score, 1),
            "confidence": confidence,
            "trend": trend,
            "label_based": False,
        }


# ─────────────────────────────────────────────
# PUBLIC API
# ─────────────────────────────────────────────

def predict_health_score(patient_id: str, readings: list[dict]) -> dict:
    """
    readings: list of dicts, each with optional keys:
      heart_rate, temperature, oxygen_saturation, blood_pressure_systolic

    Returns:
      { score: 0-100, trend, confidence, risk_label }
    """
    if not readings:
        return {"score": 75.0, "trend": "stable",
                "confidence": "low", "risk_label": "Unknown"}

    pred = HealthScorePredictor(patient_id)
    pred.fit(readings)
    result = pred.predict(readings)

    s = result["score"]
    if s >= 85:   risk = "Good Health"
    elif s >= 70: risk = "Fair — Monitor"
    elif s >= 55: risk = "Caution — Review"
    else:         risk = "At Risk — Consult Doctor"

    result["risk_label"] = risk
    return result
