"""
symptom_pattern.py
==================
Symptom Pattern Learner — a lightweight Recurrent Neural Network that
learns from a user's past assessment answers to personalise health insights.

Architecture
------------
  Input  : TF-IDF bag-of-symptoms vector (top-50 symptom tokens)
  RNN    : simple Elman RNN (1-layer, 32 hidden units)
           h_t = tanh(W_xh * x_t + W_hh * h_{t-1} + b_h)
  Output : multi-label sigmoid over 8 health categories

Health categories (output neurons):
  0 respiratory, 1 cardiovascular, 2 gastrointestinal, 3 neurological,
  4 musculoskeletal, 5 infectious, 6 metabolic, 7 mental_health

Keyword mapping provides weak supervision so the model works even
without large labelled datasets.

Persistence: weights saved per username as .npz
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

import numpy as np

WEIGHTS_DIR = Path(__file__).parent / "weights"
WEIGHTS_DIR.mkdir(exist_ok=True)

VOCAB_SIZE  = 50
HIDDEN      = 32
N_CLASSES   = 8
LR          = 0.01
EPOCHS      = 5    # fast for API use

CATEGORIES = [
    "respiratory", "cardiovascular", "gastrointestinal",
    "neurological", "musculoskeletal", "infectious", "metabolic", "mental_health",
]

# Vocabulary: top health symptom tokens
VOCAB = [
    "cough","breath","chest","heart","palpitation","bp","pressure",
    "nausea","vomit","stomach","diarrhea","constipation","abdominal",
    "headache","dizzy","migraine","confusion","seizure","vision",
    "joint","muscle","back","pain","swelling","stiffness",
    "fever","chills","fatigue","weakness","infection","cold","flu",
    "sugar","glucose","thirst","weight","insulin","diabetes",
    "sleep","anxiety","stress","mood","depression","mental","worry",
    "rash","skin","itch","allergy","bleed","urine","throat",
]
VOCAB_SIZE = len(VOCAB)   # auto-computed so assertion always passes

# Weak supervision: keyword → category index
_KW_MAP = {
    "cough":0,"breath":0,"wheeze":0,
    "chest":1,"heart":1,"palpitation":1,"bp":1,"pressure":1,
    "nausea":2,"vomit":2,"stomach":2,"diarrhea":2,"constipation":2,"abdominal":2,
    "headache":3,"dizzy":3,"migraine":3,"confusion":3,"seizure":3,"vision":3,
    "joint":4,"muscle":4,"back":4,"stiffness":4,
    "fever":5,"chills":5,"infection":5,"cold":5,"flu":5,
    "sugar":6,"glucose":6,"thirst":6,"weight":6,"insulin":6,"diabetes":6,
    "sleep":7,"anxiety":7,"stress":7,"mood":7,"depression":7,"mental":7,"worry":7,
}


# ─────────────────────────────────────────────
# TEXT → VECTOR
# ─────────────────────────────────────────────

def _tokenise(text: str) -> list[str]:
    import re
    return re.findall(r'[a-z]+', text.lower())

def vectorise(text: str) -> np.ndarray:
    tokens = _tokenise(text)
    vec = np.zeros(VOCAB_SIZE, dtype=np.float64)
    for t in tokens:
        for i, v in enumerate(VOCAB):
            if v in t or t in v:
                vec[i] += 1.0
    norm = np.linalg.norm(vec)
    return vec / norm if norm > 0 else vec


def weak_label(text: str) -> np.ndarray:
    """Generate a soft multi-label from keywords."""
    tokens = _tokenise(text)
    label = np.zeros(N_CLASSES, dtype=np.float64)
    for t in tokens:
        for kw, cat in _KW_MAP.items():
            if kw in t:
                label[cat] = 1.0
    return np.clip(label, 0, 1)


# ─────────────────────────────────────────────
# ELMAN RNN
# ─────────────────────────────────────────────

class ElmanRNN:

    def __init__(self):
        s = 0.08
        self.Wxh = np.random.randn(HIDDEN, VOCAB_SIZE).astype(np.float64) * s
        self.Whh = np.random.randn(HIDDEN, HIDDEN).astype(np.float64)     * s
        self.bh  = np.zeros((HIDDEN, 1), dtype=np.float64)
        self.Why = np.random.randn(N_CLASSES, HIDDEN).astype(np.float64)  * s
        self.by  = np.zeros((N_CLASSES, 1), dtype=np.float64)

    @staticmethod
    def _sig(x):  return 1.0 / (1.0 + np.exp(-np.clip(x, -30, 30)))

    def forward(self, x_seq: list[np.ndarray]) -> tuple[np.ndarray, list]:
        """
        x_seq : list of (VOCAB_SIZE,) vectors
        returns (probs (N_CLASSES,), cache)
        """
        h = np.zeros((HIDDEN, 1), dtype=np.float64)
        cache = []
        for x in x_seq:
            xv = x.reshape(-1, 1)
            h_ = np.tanh(self.Wxh @ xv + self.Whh @ h + self.bh)
            cache.append((xv, h, h_))
            h = h_
        logits = self.Why @ h + self.by          # (N_CLASSES, 1)
        probs  = self._sig(logits).flatten()
        return probs, cache

    def backward(self, x_seq: list[np.ndarray], target: np.ndarray,
                 cache: list) -> float:
        probs, _  = self.forward(x_seq)
        dp        = probs - target               # BCE gradient (N_CLASSES,)
        loss      = float(np.mean((probs - target)**2))

        dWhy = dp.reshape(-1, 1) @ cache[-1][2].T
        dby  = dp.reshape(-1, 1)
        dh   = self.Why.T @ dp.reshape(-1, 1)

        dWxh = np.zeros_like(self.Wxh)
        dWhh = np.zeros_like(self.Whh)
        dbh  = np.zeros_like(self.bh)

        for xv, h_prev, h_cur in reversed(cache):
            dtanh = dh * (1 - h_cur**2)
            dWxh += dtanh @ xv.T
            dWhh += dtanh @ h_prev.T
            dbh  += dtanh
            dh    = self.Whh.T @ dtanh

        for d in [dWxh, dWhh, dWhy]: np.clip(d, -5, 5, out=d)

        self.Wxh -= LR * dWxh
        self.Whh -= LR * dWhh
        self.bh  -= LR * dbh
        self.Why -= LR * dWhy
        self.by  -= LR * dby

        return loss


# ─────────────────────────────────────────────
# PATTERN LEARNER
# ─────────────────────────────────────────────

class SymptomPatternLearner:

    def __init__(self, username: str):
        self.username = username
        self.rnn = ElmanRNN()
        self._load()

    def _path(self): return WEIGHTS_DIR / f"symptom_{self.username}.npz"

    def _save(self):
        np.savez(self._path(),
            Wxh=self.rnn.Wxh, Whh=self.rnn.Whh, bh=self.rnn.bh,
            Why=self.rnn.Why, by=self.rnn.by)

    def _load(self):
        p = self._path()
        if not p.exists(): return
        try:
            d = np.load(p)
            self.rnn.Wxh=d['Wxh']; self.rnn.Whh=d['Whh']; self.rnn.bh=d['bh']
            self.rnn.Why=d['Why']; self.rnn.by=d['by']
        except Exception: pass

    def learn(self, symptom_texts: list[str]):
        """Train on a list of symptom descriptions (from past assessments)."""
        if not symptom_texts: return
        vecs   = [vectorise(t) for t in symptom_texts]
        labels = [weak_label(t) for t in symptom_texts]
        for _ in range(EPOCHS):
            for i in range(len(vecs)):
                seq = vecs[max(0, i-3):i+1]   # context window of 4
                tgt = labels[i]
                _, cache = self.rnn.forward(seq)   # get cache from forward pass
                self.rnn.backward(seq, tgt, cache)
        self._save()

    def classify(self, symptom_text: str) -> dict:
        """Classify symptom text into health categories with confidence."""
        vecs  = [vectorise(symptom_text)]
        probs, _ = self.rnn.forward(vecs)
        top = sorted(
            [(CATEGORIES[i], round(float(probs[i]) * 100, 1))
             for i in range(N_CLASSES) if probs[i] > 0.3],
            key=lambda x: -x[1]
        )
        return {
            "categories": top,
            "primary": top[0][0] if top else "general",
            "confidence_scores": {CATEGORIES[i]: round(float(probs[i])*100,1)
                                   for i in range(N_CLASSES)},
        }


# ─────────────────────────────────────────────
# PUBLIC API
# ─────────────────────────────────────────────

def analyse_symptoms(username: str, past_texts: list[str],
                     current_text: str) -> dict:
    """
    Learn from past assessment descriptions, then classify current symptoms.

    Returns:
      {
        primary_category: str,
        categories: [(name, confidence%)],
        personalised: bool,   # True if model was trained on this user's history
        suggestion: str,
      }
    """
    learner = SymptomPatternLearner(username)
    if past_texts:
        learner.learn(past_texts)

    result = learner.classify(current_text)
    result["personalised"] = bool(past_texts)

    # Map primary category to a helpful suggestion
    suggestions = {
        "respiratory":    "Consider checking SpO2 and respiratory rate. If breathing difficulty persists, see a doctor.",
        "cardiovascular": "Monitor heart rate and blood pressure. Rest and avoid strenuous activity until reviewed.",
        "gastrointestinal": "Stay hydrated and eat bland foods. If symptoms last more than 48 hours, seek advice.",
        "neurological":   "Rest in a quiet, dark room if headache. Seek immediate care for sudden severe headache or confusion.",
        "musculoskeletal": "Rest the affected area. Apply ice/heat as appropriate. Persistent pain needs evaluation.",
        "infectious":     "Stay hydrated, rest, and monitor temperature. Seek care if fever exceeds 39.5°C.",
        "metabolic":      "Check blood glucose if diabetic. Maintain regular meals and medication schedule.",
        "mental_health":  "Talk to someone you trust. Breathing exercises and adequate sleep can help. Professional support is available.",
    }
    result["suggestion"] = suggestions.get(result["primary"],
        "Monitor your symptoms and consult a healthcare professional if they worsen.")
    return result
