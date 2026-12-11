"""
lstm_anomaly.py
===============
Vitals Anomaly Detection using a pure-NumPy LSTM.

Architecture
------------
  Input sequence  : last N readings of a single vital type
  LSTM hidden     : 32 units  (the RNN "memory" that learns normal patterns)
  Output          : predicted next value
  Anomaly rule    : |actual − predicted| > k * rolling_std  → anomaly

This is a true LSTM with forget, input, cell, and output gates — no shortcuts.
Weights are trained online (incremental gradient descent) so the model keeps
updating as more vitals are recorded.

Persistence
-----------
Weights are saved as a .npz file per (patient_id, vital_type) so the model
remembers what it learned between server restarts.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Optional

import numpy as np

WEIGHTS_DIR = Path(__file__).parent / "weights"
WEIGHTS_DIR.mkdir(exist_ok=True)

SEQ_LEN    = 6      # how many past readings to look at
HIDDEN     = 32     # LSTM hidden units
LR         = 0.005  # learning rate
EPOCHS     = 5      # training epochs per fit call (fast for API use)
ANOMALY_K  = 2.5    # standard deviations threshold


# ─────────────────────────────────────────────
# LSTM CELL  (pure NumPy)
# ─────────────────────────────────────────────

class LSTMCell:
    """Single-step LSTM cell with 1 input feature."""

    def __init__(self, hidden: int = HIDDEN):
        self.H = hidden
        # Weight matrices: input (1) + hidden concatenated → 4 gates
        scale = 0.1
        sz = (self.H, 1 + self.H)
        self.Wf = np.random.randn(*sz).astype(np.float64) * scale
        self.Wi = np.random.randn(*sz).astype(np.float64) * scale
        self.Wc = np.random.randn(*sz).astype(np.float64) * scale
        self.Wo = np.random.randn(*sz).astype(np.float64) * scale
        self.bf = np.zeros((self.H, 1), dtype=np.float64)
        self.bi = np.zeros((self.H, 1), dtype=np.float64)
        self.bc = np.zeros((self.H, 1), dtype=np.float64)
        self.bo = np.zeros((self.H, 1), dtype=np.float64)
        # Output layer: hidden → 1
        self.Wy = np.random.randn(1, self.H).astype(np.float64) * scale
        self.by = np.zeros((1, 1), dtype=np.float64)

    # ── sigmoid / tanh ──
    @staticmethod
    def _sig(x):  return 1.0 / (1.0 + np.exp(-np.clip(x, -30, 30)))
    @staticmethod
    def _tanh(x): return np.tanh(np.clip(x, -30, 30))

    def forward(self, x_seq: np.ndarray) -> tuple[np.ndarray, list]:
        """
        x_seq : (seq_len,) normalised values
        returns (predictions, cache) where predictions shape (seq_len,)
        """
        h = np.zeros((self.H, 1), dtype=np.float64)
        c = np.zeros((self.H, 1), dtype=np.float64)
        preds: list[float] = []
        cache: list[dict]  = []

        for t in range(len(x_seq)):
            x = np.array([[x_seq[t]]], dtype=np.float64)       # (1,1)
            xh = np.vstack([x, h])                              # (1+H, 1)

            f  = self._sig( self.Wf @ xh + self.bf )
            i  = self._sig( self.Wi @ xh + self.bi )
            g  = self._tanh(self.Wc @ xh + self.bc )
            o  = self._sig( self.Wo @ xh + self.bo )
            c_ = f * c + i * g
            h_ = o * self._tanh(c_)
            y  = self.Wy @ h_ + self.by                         # (1,1)

            cache.append(dict(x=x, h=h, c=c, xh=xh, f=f, i=i, g=g, o=o,
                              c_=c_, h_=h_, y=y))
            h, c = h_, c_
            preds.append(float(y.flat[0]))

        return np.array(preds), cache

    def backward(self, x_seq: np.ndarray, targets: np.ndarray,
                 cache: list[dict]) -> float:
        """BPTT — returns MSE loss, updates weights in place."""
        dWf = np.zeros_like(self.Wf)
        dWi = np.zeros_like(self.Wi)
        dWc = np.zeros_like(self.Wc)
        dWo = np.zeros_like(self.Wo)
        dbf = np.zeros_like(self.bf)
        dbi = np.zeros_like(self.bi)
        dbc = np.zeros_like(self.bc)
        dbo = np.zeros_like(self.bo)
        dWy = np.zeros_like(self.Wy)
        dby = np.zeros_like(self.by)

        dh_next = np.zeros((self.H, 1), dtype=np.float64)
        dc_next = np.zeros((self.H, 1), dtype=np.float64)
        total_loss = 0.0

        for t in reversed(range(len(x_seq))):
            ca = cache[t]
            y_pred = ca['y']
            y_true = np.array([[targets[t]]], dtype=np.float64)
            dy = y_pred - y_true                     # MSE grad
            total_loss += float((dy ** 2).flat[0])

            # output layer grads
            dWy += dy @ ca['h_'].T
            dby += dy

            # hidden grad
            dh = self.Wy.T @ dy + dh_next
            dc = dh * ca['o'] * (1 - np.tanh(ca['c_'])**2) + dc_next

            # gate grads
            df = dc * ca['c']  * ca['f'] * (1 - ca['f'])
            di = dc * ca['g']  * ca['i'] * (1 - ca['i'])
            dg = dc * ca['i']  * (1 - ca['g']**2)
            do = dh * self._tanh(ca['c_']) * ca['o'] * (1 - ca['o'])

            dWf += df @ ca['xh'].T;  dbf += df
            dWi += di @ ca['xh'].T;  dbi += di
            dWc += dg @ ca['xh'].T;  dbc += dg
            dWo += do @ ca['xh'].T;  dbo += do

            dxh = (self.Wf.T @ df + self.Wi.T @ di +
                   self.Wc.T @ dg + self.Wo.T @ do)
            dh_next = dxh[1:]
            dc_next = dc * ca['f']

        # Gradient clipping
        for d in [dWf, dWi, dWc, dWo, dWy]:
            np.clip(d, -5, 5, out=d)

        self.Wf -= LR * dWf;  self.bf -= LR * dbf
        self.Wi -= LR * dWi;  self.bi -= LR * dbi
        self.Wc -= LR * dWc;  self.bc -= LR * dbc
        self.Wo -= LR * dWo;  self.bo -= LR * dbo
        self.Wy -= LR * dWy;  self.by -= LR * dby

        return total_loss / len(x_seq)


# ─────────────────────────────────────────────
# ANOMALY DETECTOR
# ─────────────────────────────────────────────

class VitalsAnomalyDetector:
    """
    Wraps an LSTMCell with:
    - z-score normalisation per vital type
    - sliding-window training
    - anomaly scoring
    - file-based weight persistence
    """

    def __init__(self, patient_id: str, vital_type: str):
        self.patient_id = patient_id
        self.vital_type = vital_type
        self._key = f"{patient_id}_{vital_type.replace(' ', '_')}"
        self.cell = LSTMCell(HIDDEN)
        self.mu: float = 0.0
        self.sigma: float = 1.0
        self._load()

    def _path(self) -> Path:
        return WEIGHTS_DIR / f"{self._key}.npz"

    def _save(self):
        p = self._path()
        np.savez(p,
            Wf=self.cell.Wf, Wi=self.cell.Wi,
            Wc=self.cell.Wc, Wo=self.cell.Wo,
            bf=self.cell.bf, bi=self.cell.bi,
            bc=self.cell.bc, bo=self.cell.bo,
            Wy=self.cell.Wy, by=self.cell.by,
            mu=np.array([self.mu]), sigma=np.array([self.sigma]),
        )

    def _load(self):
        p = self._path()
        if not p.exists():
            return
        try:
            d = np.load(p)
            self.cell.Wf = d['Wf']; self.cell.Wi = d['Wi']
            self.cell.Wc = d['Wc']; self.cell.Wo = d['Wo']
            self.cell.bf = d['bf']; self.cell.bi = d['bi']
            self.cell.bc = d['bc']; self.cell.bo = d['bo']
            self.cell.Wy = d['Wy']; self.cell.by = d['by']
            self.mu      = float(d['mu'][0])
            self.sigma   = float(d['sigma'][0])
        except Exception:
            pass   # corrupt file — start fresh

    def _normalise(self, values: list[float]) -> np.ndarray:
        arr = np.array(values, dtype=np.float64)
        self.mu    = float(np.mean(arr))
        self.sigma = float(np.std(arr)) or 1.0
        return (arr - self.mu) / self.sigma

    def fit(self, values: list[float]) -> float:
        """Train on the provided sequence. Returns final MSE loss."""
        if len(values) < SEQ_LEN + 1:
            return 0.0
        norm = self._normalise(values)
        # Build sliding windows
        X = np.array([norm[i:i+SEQ_LEN]  for i in range(len(norm) - SEQ_LEN)])
        Y = np.array([norm[i+1:i+SEQ_LEN+1] for i in range(len(norm) - SEQ_LEN)])
        last_loss = 0.0
        for _ in range(EPOCHS):
            for x_seq, y_seq in zip(X, Y):
                _, cache = self.cell.forward(x_seq)
                last_loss = self.cell.backward(x_seq, y_seq, cache)
        self._save()
        return last_loss

    def predict_next(self, values: list[float]) -> float:
        """Predict the next value (denormalised)."""
        if len(values) < SEQ_LEN:
            return float(np.mean(values))
        norm = (np.array(values[-SEQ_LEN:], dtype=np.float64) - self.mu) / (self.sigma or 1.0)
        preds, _ = self.cell.forward(norm)
        return float(preds[-1]) * self.sigma + self.mu

    def score(self, values: list[float]) -> list[dict]:
        """
        Return anomaly info for each point.
        Each dict: {value, predicted, error, z_error, is_anomaly}
        """
        if len(values) < SEQ_LEN + 1:
            return [{"value": v, "predicted": v, "error": 0.0,
                     "z_error": 0.0, "is_anomaly": False} for v in values]

        norm = (np.array(values, dtype=np.float64) - self.mu) / (self.sigma or 1.0)
        results: list[dict] = []
        errors: list[float] = []

        for i in range(len(values)):
            if i < SEQ_LEN:
                results.append({"value": values[i], "predicted": values[i],
                                 "error": 0.0, "z_error": 0.0, "is_anomaly": False})
                continue
            seq = norm[i - SEQ_LEN:i]
            preds, _ = self.cell.forward(seq)
            pred_norm = preds[-1]
            pred_val  = pred_norm * self.sigma + self.mu
            err = abs(values[i] - pred_val)
            errors.append(err)
            results.append({"value": values[i], "predicted": round(pred_val, 2),
                             "error": round(err, 2), "z_error": 0.0, "is_anomaly": False})

        if errors:
            err_std = float(np.std(errors)) or 1.0
            err_mu  = float(np.mean(errors))
            for i, r in enumerate(results):
                if r["error"] > 0:
                    z = (r["error"] - err_mu) / err_std
                    r["z_error"] = round(z, 2)
                    r["is_anomaly"] = z > ANOMALY_K

        return results


# ─────────────────────────────────────────────
# PUBLIC API (called by the backend service)
# ─────────────────────────────────────────────

def analyse_vitals(patient_id: str, vital_type: str,
                   values: list[float]) -> dict:
    """
    Fit the LSTM on the given values, then score them.
    Returns:
        {
          "anomalies": [ {index, value, predicted, error, z_error} ],
          "predicted_next": float,
          "risk_level": "low" | "medium" | "high",
          "training_loss": float,
        }
    """
    if not values or len(values) < 3:
        return {"anomalies": [], "predicted_next": None,
                "risk_level": "low", "training_loss": 0.0}

    det = VitalsAnomalyDetector(patient_id, vital_type)
    loss = det.fit(values)
    scores = det.score(values)
    predicted_next = det.predict_next(values)

    anomalies = [
        {"index": i, **s}
        for i, s in enumerate(scores) if s["is_anomaly"]
    ]

    n_anomalies = len(anomalies)
    if n_anomalies == 0:         risk = "low"
    elif n_anomalies <= 2:       risk = "medium"
    else:                        risk = "high"

    return {
        "anomalies": anomalies,
        "predicted_next": round(predicted_next, 2),
        "risk_level": risk,
        "training_loss": round(loss, 5),
    }
