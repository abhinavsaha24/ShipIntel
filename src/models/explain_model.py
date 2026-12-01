"""Global feature importance (permutation & model-specific) for ShipIntel."""

from __future__ import annotations

from typing import Any

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance

from src.features.build_features import CATEGORICAL_FEATURES, NUMERICAL_FEATURES
from src.utils.helpers import load_config, resolve_path, save_json, setup_logger


def explain_selected_model() -> list[dict[str, Any]]:
    """Compute permutation importance on validation set and save CSV + PNG + JSON."""
    logger = setup_logger("shipintel.explain")
    cfg = load_config()
    seed = int(cfg["project"]["random_seed"])
    target_col = cfg["data"]["target_column"]

    models_dir = resolve_path(cfg["paths"]["models_dir"])
    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    reports_dir = resolve_path(cfg["paths"]["reports_dir"])
    fig_dir = resolve_path(cfg["paths"]["figures_dir"])

    best_model = joblib.load(models_dir / "best_model.pkl")
    preprocessor = joblib.load(models_dir / "preprocessor.pkl")
    encoded_names = joblib.load(models_dir / "feature_names.pkl")

    df_val = pd.read_csv(splits_dir / "validation.csv")
    feature_cols = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
    X_val = preprocessor.transform(df_val[feature_cols])
    y_val = df_val[target_col].to_numpy()

    perm = permutation_importance(
        best_model, X_val, y_val, scoring="roc_auc", n_repeats=15, random_state=seed, n_jobs=-1
    )

    if hasattr(best_model, "feature_importances_"):
        model_imp = np.asarray(best_model.feature_importances_, dtype=float)
    elif hasattr(best_model, "coef_"):
        model_imp = np.abs(best_model.coef_[0])
    else:
        model_imp = np.zeros(len(encoded_names), dtype=float)

    rows = []
    for idx, name in enumerate(encoded_names):
        rows.append({
            "feature": str(name),
            "permutation_importance_mean": round(float(perm.importances_mean[idx]), 6),
            "permutation_importance_std": round(float(perm.importances_std[idx]), 6),
            "model_specific_importance": round(float(model_imp[idx]), 6),
        })

    imp_df = pd.DataFrame(rows).sort_values("permutation_importance_mean", ascending=False).reset_index(drop=True)
    imp_df.to_csv(reports_dir / "feature_importance.csv", index=False)

    # Aggregate importance back to the 7 raw pre-dispatch inputs for high-level interpretability
    raw_groups = {
        "discount_offered": ["discount_offered", "discount_to_cost_ratio"],
        "weight_in_gms": ["weight_in_gms", "weight_category_", "cost_per_kg"],
        "cost_of_the_product": ["cost_of_the_product", "cost_category_"],
        "prior_purchases": ["prior_purchases", "prior_purchase_category_"],
        "warehouse_block": ["warehouse_block_", "warehouse_mode_"],
        "mode_of_shipment": ["mode_of_shipment_", "warehouse_mode_"],
        "product_importance": ["product_importance_"],
    }
    grouped_rows = []
    for raw_name, prefixes in raw_groups.items():
        mask = imp_df["feature"].apply(lambda f: any(f == p or f.startswith(p) for p in prefixes))
        grouped_rows.append({
            "raw_feature": raw_name,
            "aggregated_permutation_importance": round(float(imp_df.loc[mask, "permutation_importance_mean"].sum()), 6),
            "aggregated_model_importance": round(float(imp_df.loc[mask, "model_specific_importance"].sum()), 6),
        })
    grouped_df = pd.DataFrame(grouped_rows).sort_values("aggregated_permutation_importance", ascending=False)

    save_json(
        {
            "encoded_features": imp_df.head(20).to_dict(orient="records"),
            "grouped_raw_features": grouped_df.to_dict(orient="records"),
        },
        reports_dir / "feature_importance.json",
    )

    # Plot top 15 encoded features
    top15 = imp_df.head(15).iloc[::-1]
    fig, ax = plt.subplots(figsize=(8.5, 5.5))
    ax.barh(top15["feature"], top15["permutation_importance_mean"], xerr=top15["permutation_importance_std"], color="#2563EB", alpha=0.9)
    ax.set_title("Top 15 Features by Permutation Importance (Validation ROC-AUC Drop)")
    ax.set_xlabel("Mean ROC-AUC Decrease on Permutation")
    fig.tight_layout()
    fig.savefig(fig_dir / "feature_importance.png", dpi=150)
    plt.close(fig)

    logger.info("Saved feature importance CSV, JSON, and figure.")
    return imp_df.to_dict(orient="records")


if __name__ == "__main__":
    explain_selected_model()
