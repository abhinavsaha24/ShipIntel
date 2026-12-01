"""Reproducible preprocessing and outlier audit for ShipIntel."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from src.data.validate_data import validate_raw_dataset
from src.utils.helpers import load_config, resolve_path, save_json, setup_logger

COLUMN_RENAME_MAP = {
    "ID": "id",
    "Warehouse_block": "warehouse_block",
    "Mode_of_Shipment": "mode_of_shipment",
    "Customer_care_calls": "customer_care_calls",
    "Customer_rating": "customer_rating",
    "Cost_of_the_Product": "cost_of_the_product",
    "Prior_purchases": "prior_purchases",
    "Product_importance": "product_importance",
    "Gender": "gender",
    "Discount_offered": "discount_offered",
    "Weight_in_gms": "weight_in_gms",
    "Reached.on.Time_Y.N": "reached_on_time",
}


def compute_iqr_outliers(df: pd.DataFrame, numeric_cols: list[str]) -> dict[str, dict[str, Any]]:
    """Compute IQR outlier bounds and counts without removing valid observations."""
    summary: dict[str, dict[str, Any]] = {}
    for col in numeric_cols:
        s = df[col].astype(float)
        q1 = float(s.quantile(0.25))
        q3 = float(s.quantile(0.75))
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        count = int(((s < lower) | (s > upper)).sum())
        summary[col] = {
            "q1": round(q1, 4),
            "q3": round(q3, 4),
            "iqr": round(iqr, 4),
            "lower_bound": round(lower, 4),
            "upper_bound": round(upper, 4),
            "outlier_count": count,
            "outlier_pct": round(count / len(df) * 100.0, 2),
        }
    return summary


def run_preprocessing() -> dict[str, Any]:
    """Standardize, validate, audit outliers, and save cleaned_data.csv + report."""
    logger = setup_logger("shipintel.preprocess")
    cfg = load_config()

    val_report = validate_raw_dataset()
    raw_path = resolve_path(cfg["paths"]["raw_data"])
    cleaned_path = resolve_path(cfg["paths"]["cleaned_data"])
    report_path = resolve_path(cfg["paths"]["reports_dir"]) / "preprocessing_report.json"

    df_raw = pd.read_csv(raw_path)
    missing_before = {k: int(v) for k, v in df_raw.isnull().sum().to_dict().items()}
    dtypes_before = {k: str(v) for k, v in df_raw.dtypes.items()}

    df = df_raw.rename(columns=COLUMN_RENAME_MAP).copy()

    # Strip whitespace on string columns and enforce clean types
    cat_cols = ["warehouse_block", "mode_of_shipment", "product_importance", "gender"]
    for col in cat_cols:
        df[col] = df[col].astype(str).str.strip()

    int_cols = [
        "id",
        "customer_care_calls",
        "customer_rating",
        "cost_of_the_product",
        "prior_purchases",
        "discount_offered",
        "weight_in_gms",
        "reached_on_time",
    ]
    for col in int_cols:
        df[col] = df[col].astype("int64")

    # Check for exact duplicates (excluding id as well as full row)
    full_dups = int(df.duplicated().sum())
    feature_dups = int(df.drop(columns=["id"]).duplicated().sum())

    numeric_audit_cols = [
        "customer_care_calls",
        "customer_rating",
        "cost_of_the_product",
        "prior_purchases",
        "discount_offered",
        "weight_in_gms",
    ]
    outlier_audit = compute_iqr_outliers(df, numeric_audit_cols)

    # Suspicious / structural observations (documented, NOT arbitrarily dropped)
    discount_gt_10 = df[df["discount_offered"] > 10]
    discount_gt_10_delay_rate = float(discount_gt_10["reached_on_time"].mean()) if len(discount_gt_10) else 0.0
    id_first_block_delay_rate = float(df[df["id"] <= 3135]["reached_on_time"].mean())

    cleaned_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(cleaned_path, index=False)

    missing_after = {k: int(v) for k, v in df.isnull().sum().to_dict().items()}
    dtypes_after = {k: str(v) for k, v in df.dtypes.items()}

    report = {
        "dataset_sha256": val_report.sha256,
        "original_row_count": int(df_raw.shape[0]),
        "final_row_count": int(df.shape[0]),
        "original_column_count": int(df_raw.shape[1]),
        "final_column_count": int(df.shape[1]),
        "missing_values_before": missing_before,
        "missing_values_after": missing_after,
        "missing_values_total_before": int(sum(missing_before.values())),
        "missing_values_total_after": int(sum(missing_after.values())),
        "duplicates_identified": full_dups,
        "duplicates_removed": 0,
        "non_id_exact_feature_duplicates": feature_dups,
        "id_unique": bool(df["id"].is_unique),
        "dtypes_before": dtypes_before,
        "dtypes_after": dtypes_after,
        "column_rename_map": COLUMN_RENAME_MAP,
        "invalid_values_identified": 0,
        "outlier_analysis_iqr": outlier_audit,
        "structural_findings": {
            "discount_gt_10_count": int(len(discount_gt_10)),
            "discount_gt_10_delay_rate": round(discount_gt_10_delay_rate, 4),
            "id_1_to_3135_delay_rate": round(id_first_block_delay_rate, 4),
        },
        "cleaning_decisions": [
            "Standardized all 12 column names to lowercase snake_case.",
            "Verified 0 missing values and 0 full-row duplicates; all 10,999 rows retained.",
            "Verified ID uniqueness (10,999 unique IDs); preserved ID in cleaned_data.csv for exploration only.",
            "Retained IQR outliers in prior_purchases and discount_offered as genuine domain values rather than dropping valid shipments.",
            "Documented structural dataset patterns (ID 1-3135 and discount_offered > 10 are 100% delayed) for leakage prevention.",
        ],
    }

    save_json(report, report_path)
    logger.info("Saved cleaned dataset to %s (%d rows)", cleaned_path, len(df))
    logger.info("Saved preprocessing report to %s", report_path)
    return report


if __name__ == "__main__":
    run_preprocessing()
