"""Dataset validation checks for ShipIntel."""

from __future__ import annotations

from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any

import pandas as pd

from src.utils.helpers import compute_sha256, load_config, resolve_path, setup_logger

EXPECTED_RAW_COLUMNS = [
    "ID",
    "Warehouse_block",
    "Mode_of_Shipment",
    "Customer_care_calls",
    "Customer_rating",
    "Cost_of_the_Product",
    "Prior_purchases",
    "Product_importance",
    "Gender",
    "Discount_offered",
    "Weight_in_gms",
    "Reached.on.Time_Y.N",
]

ALLOWED_CATEGORIES = {
    "Warehouse_block": {"A", "B", "C", "D", "F"},
    "Mode_of_Shipment": {"Ship", "Flight", "Road"},
    "Product_importance": {"low", "medium", "high"},
    "Gender": {"F", "M"},
}

NUMERIC_BOUNDS = {
    "ID": (1, 1_000_000),
    "Customer_care_calls": (0, 20),
    "Customer_rating": (1, 5),
    "Cost_of_the_Product": (1, 10_000),
    "Prior_purchases": (0, 100),
    "Discount_offered": (0, 100),
    "Weight_in_gms": (1, 100_000),
    "Reached.on.Time_Y.N": (0, 1),
}


@dataclass
class ValidationReport:
    is_valid: bool
    row_count: int
    column_count: int
    sha256: str
    missing_columns: list[str]
    extra_columns: list[str]
    missing_values_total: int
    duplicate_rows: int
    id_unique: bool
    invalid_categories: dict[str, list[str]]
    out_of_range_counts: dict[str, int]
    class_distribution: dict[str, int]
    errors: list[str]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def validate_raw_dataset(raw_path: str | Path | None = None) -> ValidationReport:
    """Validate raw Train.csv schema, types, ranges, categories, and uniqueness."""
    logger = setup_logger("shipintel.validate")
    cfg = load_config()
    path = resolve_path(raw_path or cfg["paths"]["raw_data"])

    if not path.exists():
        raise FileNotFoundError(f"Raw dataset not found at {path}")

    df = pd.read_csv(path)
    sha256 = compute_sha256(path)
    errors: list[str] = []

    missing_cols = [c for c in EXPECTED_RAW_COLUMNS if c not in df.columns]
    extra_cols = [c for c in df.columns if c not in EXPECTED_RAW_COLUMNS]
    if missing_cols:
        errors.append(f"Missing expected columns: {missing_cols}")

    missing_total = int(df.isnull().sum().sum())
    dup_rows = int(df.duplicated().sum())
    id_unique = bool(df["ID"].is_unique) if "ID" in df.columns else False
    if not id_unique:
        errors.append("ID column is not unique.")

    invalid_cats: dict[str, list[str]] = {}
    for col, allowed in ALLOWED_CATEGORIES.items():
        if col in df.columns:
            observed = set(df[col].dropna().astype(str).unique())
            unexpected = sorted(observed - allowed)
            if unexpected:
                invalid_cats[col] = unexpected
                errors.append(f"Unexpected categories in {col}: {unexpected}")

    out_of_range: dict[str, int] = {}
    for col, (lo, hi) in NUMERIC_BOUNDS.items():
        if col in df.columns:
            bad = int(((df[col] < lo) | (df[col] > hi)).sum())
            out_of_range[col] = bad
            if bad > 0:
                errors.append(f"{col} has {bad} out-of-range values outside [{lo}, {hi}].")

    target_col = cfg["data"]["raw_target_column"]
    class_dist = (
        {str(k): int(v) for k, v in df[target_col].value_counts().to_dict().items()}
        if target_col in df.columns
        else {}
    )

    is_valid = len(errors) == 0
    report = ValidationReport(
        is_valid=is_valid,
        row_count=int(df.shape[0]),
        column_count=int(df.shape[1]),
        sha256=sha256,
        missing_columns=missing_cols,
        extra_columns=extra_cols,
        missing_values_total=missing_total,
        duplicate_rows=dup_rows,
        id_unique=id_unique,
        invalid_categories=invalid_cats,
        out_of_range_counts=out_of_range,
        class_distribution=class_dist,
        errors=errors,
    )

    logger.info(
        "Validated %s: %d rows, %d cols, valid=%s, missing=%d, duplicates=%d",
        path.name,
        report.row_count,
        report.column_count,
        report.is_valid,
        report.missing_values_total,
        report.duplicate_rows,
    )
    if not is_valid:
        raise ValueError(f"Dataset validation failed: {errors}")
    return report


if __name__ == "__main__":
    validate_raw_dataset()
