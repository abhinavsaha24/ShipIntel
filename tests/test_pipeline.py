"""Automated Python tests for ShipIntel ML pipeline, leakage prevention, and parity."""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

from src.data.validate_data import validate_raw_dataset
from src.features.build_features import (
    CATEGORICAL_FEATURES,
    FORBIDDEN_LEAKAGE_COLUMNS,
    NUMERICAL_FEATURES,
    check_no_leakage,
    engineer_features_df,
)
from src.models.export_model import _eval_exported_batch
from src.models.predict import get_risk_band, predict_single
from src.utils.helpers import load_config, resolve_path


def test_raw_dataset_validates() -> None:
    report = validate_raw_dataset()
    assert report.is_valid
    assert report.row_count == 10999
    assert report.column_count == 12
    assert report.missing_values_total == 0
    assert report.duplicate_rows == 0
    assert report.id_unique


def test_leakage_prevention_guard() -> None:
    model_features = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
    check_no_leakage(model_features)
    for forbidden in ["id", "customer_care_calls", "customer_rating", "gender", "reached_on_time"]:
        assert forbidden not in model_features
        with pytest.raises(ValueError):
            check_no_leakage(model_features + [forbidden])


def test_split_integrity_and_stratification() -> None:
    cfg = load_config()
    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    train_df = pd.read_csv(splits_dir / "train.csv")
    val_df = pd.read_csv(splits_dir / "validation.csv")
    test_df = pd.read_csv(splits_dir / "test.csv")

    assert len(train_df) + len(val_df) + len(test_df) == 10999
    assert set(train_df["id"]).isdisjoint(set(val_df["id"]))
    assert set(train_df["id"]).isdisjoint(set(test_df["id"]))
    assert set(val_df["id"]).isdisjoint(set(test_df["id"]))

    target = cfg["data"]["target_column"]
    assert abs(train_df[target].mean() - test_df[target].mean()) < 0.01


def test_single_prediction_and_risk_bands() -> None:
    res = predict_single({
        "warehouse_block": "F",
        "mode_of_shipment": "Ship",
        "cost_of_the_product": 210,
        "prior_purchases": 3,
        "product_importance": "medium",
        "discount_offered": 5,
        "weight_in_gms": 4200,
    })
    assert res["predicted_class"] in (0, 1)
    assert res["predicted_label"] in ("On-Time Delivery", "Delayed Delivery")
    assert abs(res["probability_delayed"] + res["probability_on_time"] - 1.0) < 1e-4
    assert res["risk_band"] in ("Low Risk", "Moderate Risk", "High Risk")
    assert get_risk_band(0.20) == "Low Risk"
    assert get_risk_band(0.50) == "Moderate Risk"
    assert get_risk_band(0.80) == "High Risk"


def test_exported_model_full_test_set_parity() -> None:
    cfg = load_config()
    models_dir = resolve_path(cfg["paths"]["models_dir"])
    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    deploy_path = resolve_path(cfg["paths"]["deployment_model_dir"]) / "model_export.json"

    assert deploy_path.exists()
    with open(deploy_path, "r", encoding="utf-8") as f:
        exported = json.load(f)

    preprocessor = joblib.load(models_dir / "preprocessor.pkl")
    best_model = joblib.load(models_dir / "best_model.pkl")
    df_test = pd.read_csv(splits_dir / "test.csv")

    X_test = preprocessor.transform(df_test[NUMERICAL_FEATURES + CATEGORICAL_FEATURES])
    py_probs = best_model.predict_proba(X_test)[:, 1]
    py_preds = (py_probs >= 0.5).astype(int)

    exp_probs = _eval_exported_batch(exported, df_test)
    exp_preds = (exp_probs >= 0.5).astype(int)

    assert np.array_equal(py_preds, exp_preds)
    assert float(np.max(np.abs(py_probs - exp_probs))) < 1e-5
