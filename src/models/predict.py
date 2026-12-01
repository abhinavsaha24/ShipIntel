"""Python prediction helper for ShipIntel using saved artifacts."""

from __future__ import annotations

from typing import Any

import joblib
import pandas as pd

from src.features.build_features import (
    CATEGORICAL_FEATURES,
    NUMERICAL_FEATURES,
    engineer_features_df,
)
from src.utils.helpers import load_config, resolve_path


def get_risk_band(delayed_prob: float, cfg: dict[str, Any] | None = None) -> str:
    """Map delayed probability to Low, Moderate, or High Risk band."""
    c = cfg or load_config()
    low_max = float(c["risk_bands"]["low_max"])
    mod_max = float(c["risk_bands"]["moderate_max"])
    if delayed_prob < low_max:
        return "Low Risk"
    if delayed_prob <= mod_max:
        return "Moderate Risk"
    return "High Risk"


def predict_single(payload: dict[str, Any]) -> dict[str, Any]:
    """Predict delivery outcome and probabilities for a single pre-dispatch shipment."""
    cfg = load_config()
    models_dir = resolve_path(cfg["paths"]["models_dir"])
    preprocessor = joblib.load(models_dir / "preprocessor.pkl")
    model = joblib.load(models_dir / "best_model.pkl")

    df_in = pd.DataFrame([payload])
    df_feat = engineer_features_df(df_in)
    X = preprocessor.transform(df_feat[NUMERICAL_FEATURES + CATEGORICAL_FEATURES])

    prob_delayed = float(model.predict_proba(X)[0, 1])
    prob_on_time = 1.0 - prob_delayed
    pred_class = 1 if prob_delayed >= 0.5 else 0
    label = cfg["data"]["target_mapping"][pred_class]

    return {
        "predicted_class": pred_class,
        "predicted_label": label,
        "probability_delayed": round(prob_delayed, 6),
        "probability_on_time": round(prob_on_time, 6),
        "risk_band": get_risk_band(prob_delayed, cfg),
    }
