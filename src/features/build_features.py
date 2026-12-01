"""Feature engineering, leakage prevention, and stratified splitting for ShipIntel."""

from __future__ import annotations

from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from src.utils.helpers import load_config, resolve_path, save_json, setup_logger

FORBIDDEN_LEAKAGE_COLUMNS = {
    "id",
    "ID",
    "customer_care_calls",
    "Customer_care_calls",
    "customer_rating",
    "Customer_rating",
    "gender",
    "Gender",
    "reached_on_time",
    "Reached.on.Time_Y.N",
}

APPROVED_RAW_INPUTS = [
    "warehouse_block",
    "mode_of_shipment",
    "cost_of_the_product",
    "prior_purchases",
    "product_importance",
    "discount_offered",
    "weight_in_gms",
]

NUMERICAL_FEATURES = [
    "cost_of_the_product",
    "prior_purchases",
    "discount_offered",
    "weight_in_gms",
    "discount_to_cost_ratio",
    "cost_per_kg",
]

CATEGORICAL_FEATURES = [
    "warehouse_block",
    "mode_of_shipment",
    "product_importance",
    "weight_category",
    "cost_category",
    "prior_purchase_category",
    "warehouse_mode",
]


def engineer_features_df(df_in: pd.DataFrame) -> pd.DataFrame:
    """Create deterministic pre-dispatch engineered features from approved raw inputs."""
    df = df_in.copy()

    # Deterministic ratio and interaction features
    df["discount_to_cost_ratio"] = np.round(
        df["discount_offered"].astype(float) / np.maximum(df["cost_of_the_product"].astype(float), 1.0),
        6,
    )
    df["cost_per_kg"] = np.round(
        df["cost_of_the_product"].astype(float) / np.maximum(df["weight_in_gms"].astype(float) / 1000.0, 0.001),
        6,
    )

    # Fixed domain-threshold bins (no target or distribution fitting)
    df["weight_category"] = np.where(
        df["weight_in_gms"] < 2000,
        "light",
        np.where(df["weight_in_gms"] <= 4500, "medium", "heavy"),
    )
    df["cost_category"] = np.where(
        df["cost_of_the_product"] < 170,
        "low",
        np.where(df["cost_of_the_product"] <= 245, "medium", "high"),
    )
    df["prior_purchase_category"] = np.where(
        df["prior_purchases"] <= 3,
        "repeat_low",
        np.where(df["prior_purchases"] <= 5, "repeat_mid", "loyal"),
    )
    df["warehouse_mode"] = df["warehouse_block"].astype(str) + "_" + df["mode_of_shipment"].astype(str)
    return df


def check_no_leakage(feature_columns: list[str]) -> None:
    """Raise ValueError if any excluded, identifier, or target column is present."""
    leaked = [col for col in feature_columns if col in FORBIDDEN_LEAKAGE_COLUMNS]
    if leaked:
        raise ValueError(f"Leakage check failed! Forbidden columns in features: {leaked}")


def build_features_and_splits() -> dict[str, Any]:
    """Engineer features, split 70/15/15 stratified, fit preprocessor on train only."""
    logger = setup_logger("shipintel.features")
    cfg = load_config()
    seed = int(cfg["project"]["random_seed"])

    df_clean = pd.read_csv(resolve_path(cfg["paths"]["cleaned_data"]))
    df_feat = engineer_features_df(df_clean)

    # Save human-readable feature-engineered dataset
    final_path = resolve_path(cfg["paths"]["final_data"])
    final_path.parent.mkdir(parents=True, exist_ok=True)
    df_feat.to_csv(final_path, index=False)

    model_feature_cols = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
    check_no_leakage(model_feature_cols)

    target_col = cfg["data"]["target_column"]

    # Stratified 70 / 15 / 15 split
    df_train, df_temp = train_test_split(
        df_feat,
        test_size=0.30,
        stratify=df_feat[target_col],
        random_state=seed,
    )
    df_val, df_test = train_test_split(
        df_temp,
        test_size=0.50,
        stratify=df_temp[target_col],
        random_state=seed,
    )

    # Verify zero ID overlap across splits
    train_ids, val_ids, test_ids = set(df_train["id"]), set(df_val["id"]), set(df_test["id"])
    assert len(train_ids & val_ids) == 0, "Train/Val ID overlap detected"
    assert len(train_ids & test_ids) == 0, "Train/Test ID overlap detected"
    assert len(val_ids & test_ids) == 0, "Val/Test ID overlap detected"

    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    splits_dir.mkdir(parents=True, exist_ok=True)
    df_train.to_csv(splits_dir / "train.csv", index=False)
    df_val.to_csv(splits_dir / "validation.csv", index=False)
    df_test.to_csv(splits_dir / "test.csv", index=False)

    # Fit preprocessor strictly on training split
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERICAL_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )
    preprocessor.fit(df_train[model_feature_cols])
    transformed_names = list(preprocessor.get_feature_names_out())

    models_dir = resolve_path(cfg["paths"]["models_dir"])
    models_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(preprocessor, models_dir / "preprocessor.pkl")
    joblib.dump(transformed_names, models_dir / "feature_names.pkl")
    save_json(
        {
            "raw_inputs": APPROVED_RAW_INPUTS,
            "model_input_columns": model_feature_cols,
            "numerical_features": NUMERICAL_FEATURES,
            "categorical_features": CATEGORICAL_FEATURES,
            "encoded_feature_names": transformed_names,
            "encoded_feature_count": len(transformed_names),
            "excluded_features": cfg["features"]["excluded_features"],
        },
        models_dir / "feature_names.json",
    )

    summary = {
        "total_rows": int(len(df_feat)),
        "train_rows": int(len(df_train)),
        "validation_rows": int(len(df_val)),
        "test_rows": int(len(df_test)),
        "train_delay_rate": round(float(df_train[target_col].mean()), 4),
        "val_delay_rate": round(float(df_val[target_col].mean()), 4),
        "test_delay_rate": round(float(df_test[target_col].mean()), 4),
        "raw_approved_features": APPROVED_RAW_INPUTS,
        "engineered_features": [
            "discount_to_cost_ratio",
            "cost_per_kg",
            "weight_category",
            "cost_category",
            "prior_purchase_category",
            "warehouse_mode",
        ],
        "encoded_feature_count": len(transformed_names),
        "excluded_features": cfg["features"]["excluded_features"],
        "leakage_check_passed": True,
    }
    save_json(summary, resolve_path(cfg["paths"]["reports_dir"]) / "feature_documentation.json")

    logger.info(
        "Built features & splits: train=%d, val=%d, test=%d, encoded_dims=%d",
        len(df_train),
        len(df_val),
        len(df_test),
        len(transformed_names),
    )
    return summary


if __name__ == "__main__":
    build_features_and_splits()
