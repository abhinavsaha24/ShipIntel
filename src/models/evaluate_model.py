"""Final test-set evaluation, subgroup audit, and evaluation plots for ShipIntel."""

from __future__ import annotations

import platform
import time
from datetime import datetime, timezone
from typing import Any

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
import xgboost
from sklearn.calibration import calibration_curve
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    precision_recall_curve,
    roc_curve,
)
from sklearn.model_selection import StratifiedKFold, learning_curve

from src.features.build_features import CATEGORICAL_FEATURES, NUMERICAL_FEATURES
from src.models.train_model import compute_classification_metrics
from src.utils.helpers import compute_sha256, load_config, load_json, resolve_path, save_json, setup_logger


def evaluate_selected_model() -> dict[str, Any]:
    """Evaluate best_model.pkl on the untouched test set and generate reports/figures."""
    logger = setup_logger("shipintel.evaluate")
    cfg = load_config()
    seed = int(cfg["project"]["random_seed"])
    target_col = cfg["data"]["target_column"]

    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    models_dir = resolve_path(cfg["paths"]["models_dir"])
    reports_dir = resolve_path(cfg["paths"]["reports_dir"])
    fig_dir = resolve_path(cfg["paths"]["figures_dir"])
    fig_dir.mkdir(parents=True, exist_ok=True)

    train_results = load_json(reports_dir / "training_results.json")
    best_name = train_results["selected_model"]
    best_model = joblib.load(models_dir / "best_model.pkl")
    preprocessor = joblib.load(models_dir / "preprocessor.pkl")

    df_train = pd.read_csv(splits_dir / "train.csv")
    df_val = pd.read_csv(splits_dir / "validation.csv")
    df_test = pd.read_csv(splits_dir / "test.csv")

    feature_cols = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
    X_train = preprocessor.transform(df_train[feature_cols])
    y_train = df_train[target_col].to_numpy()
    X_test = preprocessor.transform(df_test[feature_cols])
    y_test = df_test[target_col].to_numpy()

    t0 = time.perf_counter()
    test_pred = best_model.predict(X_test)
    test_prob = best_model.predict_proba(X_test)[:, 1]
    test_pred_time = time.perf_counter() - t0

    test_metrics = compute_classification_metrics(y_test, test_pred, test_prob)
    cls_report = classification_report(
        y_test, test_pred, target_names=["On-Time Delivery (0)", "Delayed Delivery (1)"], digits=4
    )

    # Save test predictions for error analysis & parity testing
    pred_df = df_test[
        ["id", "warehouse_block", "mode_of_shipment", "cost_of_the_product",
         "prior_purchases", "product_importance", "discount_offered", "weight_in_gms", "gender", target_col]
    ].copy()
    pred_df["predicted_class"] = test_pred
    pred_df["delayed_probability"] = np.round(test_prob, 6)
    pred_df["on_time_probability"] = np.round(1.0 - test_prob, 6)
    pred_df["correct"] = (pred_df[target_col] == pred_df["predicted_class"]).astype(int)
    pred_df.to_csv(reports_dir / "test_predictions.csv", index=False)

    # Subgroup analysis on test set
    def _subgroup_metrics(group_col: str) -> list[dict[str, Any]]:
        rows = []
        for val, grp in pred_df.groupby(group_col):
            if len(grp) < 10:
                continue
            m = compute_classification_metrics(
                grp[target_col].to_numpy(),
                grp["predicted_class"].to_numpy(),
                grp["delayed_probability"].to_numpy(),
            )
            rows.append({"group": str(val), "count": int(len(grp)), **m})
        return rows

    warehouse_eval = _subgroup_metrics("warehouse_block")
    mode_eval = _subgroup_metrics("mode_of_shipment")
    gender_fairness_eval = _subgroup_metrics("gender")

    # Error analysis (FP / FN)
    fp_df = pred_df[(pred_df[target_col] == 0) & (pred_df["predicted_class"] == 1)]
    fn_df = pred_df[(pred_df[target_col] == 1) & (pred_df["predicted_class"] == 0)]
    error_analysis = {
        "false_positives": int(len(fp_df)),
        "false_negatives": int(len(fn_df)),
        "fp_mean_discount": round(float(fp_df["discount_offered"].mean()), 2) if len(fp_df) else 0.0,
        "fn_mean_discount": round(float(fn_df["discount_offered"].mean()), 2) if len(fn_df) else 0.0,
        "fp_mean_weight": round(float(fp_df["weight_in_gms"].mean()), 2) if len(fp_df) else 0.0,
        "fn_mean_weight": round(float(fn_df["weight_in_gms"].mean()), 2) if len(fn_df) else 0.0,
    }

    # --- Figures ---
    # 1. Model comparison bar chart (validation metrics)
    cand_df = pd.DataFrame([
        {
            "Model": c["model_name"],
            "Accuracy": c["validation_metrics"]["accuracy"],
            "F1": c["validation_metrics"]["f1"],
            "ROC-AUC": c["validation_metrics"]["roc_auc"],
        }
        for c in train_results["candidates"]
    ])
    fig, ax = plt.subplots(figsize=(9, 4.8))
    x = np.arange(len(cand_df))
    w = 0.25
    ax.bar(x - w, cand_df["Accuracy"], width=w, label="Accuracy", color="#2563EB")
    ax.bar(x, cand_df["F1"], width=w, label="F1-Score", color="#0D9488")
    ax.bar(x + w, cand_df["ROC-AUC"], width=w, label="ROC-AUC", color="#0F172A")
    ax.set_xticks(x)
    ax.set_xticklabels(cand_df["Model"], rotation=15, ha="right")
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("Validation Score")
    ax.set_title("Model Comparison on Validation Set (n = 1,650)")
    ax.legend()
    fig.tight_layout()
    fig.savefig(fig_dir / "model_comparison.png", dpi=150)
    plt.close(fig)

    # 2. Confusion matrix on test set
    cm = confusion_matrix(y_test, test_pred)
    fig, ax = plt.subplots(figsize=(5.5, 4.8))
    im = ax.imshow(cm, cmap="Blues")
    ax.set_xticks([0, 1])
    ax.set_yticks([0, 1])
    ax.set_xticklabels(["On-Time (0)", "Delayed (1)"])
    ax.set_yticklabels(["On-Time (0)", "Delayed (1)"])
    ax.set_xlabel("Predicted Label")
    ax.set_ylabel("True Label")
    ax.set_title(f"Test Confusion Matrix — {best_name}")
    for i in range(2):
        for j in range(2):
            color = "white" if cm[i, j] > cm.max() / 2 else "#0F172A"
            ax.text(j, i, f"{cm[i, j]:,}", ha="center", va="center", color=color, fontsize=13, fontweight="bold")
    fig.colorbar(im, ax=ax, shrink=0.8)
    fig.tight_layout()
    fig.savefig(fig_dir / "confusion_matrix.png", dpi=150)
    plt.close(fig)

    # 3. ROC curve
    fpr, tpr, _ = roc_curve(y_test, test_prob)
    fig, ax = plt.subplots(figsize=(6.5, 5))
    ax.plot(fpr, tpr, color="#2563EB", lw=2, label=f"{best_name} (AUC = {test_metrics['roc_auc']:.4f})")
    ax.plot([0, 1], [0, 1], color="#94A3B8", linestyle="--", label="Random Baseline (AUC = 0.5000)")
    ax.set_xlabel("False Positive Rate")
    ax.set_ylabel("True Positive Rate")
    ax.set_title(f"ROC Curve on Held-Out Test Set (n = {len(y_test):,})")
    ax.legend(loc="lower right")
    ax.grid(True, alpha=0.4)
    fig.tight_layout()
    fig.savefig(fig_dir / "roc_curve.png", dpi=150)
    plt.close(fig)

    # 4. Precision-Recall curve
    prec, rec, _ = precision_recall_curve(y_test, test_prob)
    fig, ax = plt.subplots(figsize=(6.5, 5))
    ax.plot(rec, prec, color="#0D9488", lw=2, label=f"{best_name} (AP = {test_metrics['average_precision']:.4f})")
    ax.axhline(y_test.mean(), color="#94A3B8", linestyle="--", label=f"Prevalence ({y_test.mean():.4f})")
    ax.set_xlabel("Recall")
    ax.set_ylabel("Precision")
    ax.set_title(f"Precision-Recall Curve on Held-Out Test Set (n = {len(y_test):,})")
    ax.legend(loc="lower left")
    ax.grid(True, alpha=0.4)
    fig.tight_layout()
    fig.savefig(fig_dir / "precision_recall_curve.png", dpi=150)
    plt.close(fig)

    # 5. Learning curve
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=seed)
    train_sizes, train_scores, val_scores = learning_curve(
        best_model, X_train, y_train, cv=cv, scoring="roc_auc",
        train_sizes=np.linspace(0.15, 1.0, 6), n_jobs=-1
    )
    fig, ax = plt.subplots(figsize=(7, 4.8))
    ax.plot(train_sizes, train_scores.mean(axis=1), "o-", color="#2563EB", label="Training ROC-AUC")
    ax.plot(train_sizes, val_scores.mean(axis=1), "o-", color="#0D9488", label="CV Validation ROC-AUC")
    ax.fill_between(
        train_sizes,
        val_scores.mean(axis=1) - val_scores.std(axis=1),
        val_scores.mean(axis=1) + val_scores.std(axis=1),
        alpha=0.15,
        color="#0D9488",
    )
    ax.set_title(f"Learning Curve — {best_name}")
    ax.set_xlabel("Training Set Size")
    ax.set_ylabel("ROC-AUC")
    ax.legend(loc="lower right")
    ax.grid(True, alpha=0.4)
    fig.tight_layout()
    fig.savefig(fig_dir / "learning_curve.png", dpi=150)
    plt.close(fig)

    # Calibration curve data for JSON
    prob_true, prob_pred = calibration_curve(y_test, test_prob, n_bins=8, strategy="uniform")

    # Sample curve points for frontend charts (downsampled cleanly to <=60 points)
    roc_idx = np.linspace(0, len(fpr) - 1, min(60, len(fpr)), dtype=int)
    pr_idx = np.linspace(0, len(rec) - 1, min(60, len(rec)), dtype=int)

    raw_sha = compute_sha256(resolve_path(cfg["paths"]["raw_data"]))
    model_size_bytes = (models_dir / "best_model.pkl").stat().st_size

    metrics_payload = {
        "selected_model": best_name,
        "selection_criterion": train_results["selection_criterion"],
        "candidates": train_results["candidates"],
        "test_evaluation": {
            "test_samples": int(len(df_test)),
            "predict_time_sec": round(test_pred_time, 4),
            "metrics": test_metrics,
            "error_analysis": error_analysis,
            "warehouse_subgroups": warehouse_eval,
            "mode_subgroups": mode_eval,
            "gender_fairness_audit": gender_fairness_eval,
            "roc_curve": [
                {"fpr": round(float(fpr[i]), 4), "tpr": round(float(tpr[i]), 4)} for i in roc_idx
            ],
            "pr_curve": [
                {"recall": round(float(rec[i]), 4), "precision": round(float(prec[i]), 4)} for i in pr_idx
            ],
            "calibration_curve": [
                {"mean_predicted": round(float(p), 4), "fraction_positive": round(float(t), 4)}
                for t, p in zip(prob_true, prob_pred)
            ],
        },
    }
    save_json(metrics_payload, reports_dir / "metrics.json")

    perf_txt = (
        f"ShipIntel Model Performance Report\n"
        f"==================================\n"
        f"Selected Model: {best_name}\n"
        f"Selection Criterion: {train_results['selection_criterion']}\n"
        f"Train / Val / Test Sizes: {len(df_train)} / {len(df_val)} / {len(df_test)}\n\n"
        f"Test Set Metrics:\n"
        f"  Accuracy:          {test_metrics['accuracy']:.4f}\n"
        f"  Balanced Accuracy: {test_metrics['balanced_accuracy']:.4f}\n"
        f"  Precision:         {test_metrics['precision']:.4f}\n"
        f"  Recall:            {test_metrics['recall']:.4f}\n"
        f"  F1-Score:          {test_metrics['f1']:.4f}\n"
        f"  Macro F1:          {test_metrics['macro_f1']:.4f}\n"
        f"  ROC-AUC:           {test_metrics['roc_auc']:.4f}\n"
        f"  Average Precision: {test_metrics['average_precision']:.4f}\n\n"
        f"Classification Report (Held-Out Test Set):\n{cls_report}\n"
    )
    (reports_dir / "model_performance.txt").write_text(perf_txt, encoding="utf-8")

    metadata = {
        "project_name": cfg["project"]["name"],
        "model_name": best_name,
        "model_version": cfg["project"]["version"],
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_sha256": raw_sha,
        "raw_input_features": cfg["features"]["approved_raw_features"],
        "excluded_features": cfg["features"]["excluded_features"],
        "target_mapping": cfg["data"]["target_mapping"],
        "random_seed": seed,
        "split_sizes": {
            "train": int(len(df_train)),
            "validation": int(len(df_val)),
            "test": int(len(df_test)),
        },
        "validation_metrics": next(
            c["validation_metrics"] for c in train_results["candidates"] if c["model_name"] == best_name
        ),
        "test_metrics": test_metrics,
        "prediction_threshold": 0.5,
        "risk_bands": cfg["risk_bands"],
        "model_file_size_bytes": int(model_size_bytes),
        "library_versions": {
            "python": platform.python_version(),
            "scikit-learn": sklearn.__version__,
            "xgboost": xgboost.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
        },
        "known_limitations": [
            "In Train.csv, all 2,647 records with Discount_offered > 10 are labeled Delayed (1), reflecting dataset sampling/construction.",
            "Customer_rating and Customer_care_calls were excluded from the primary pre-dispatch model due to post-shipment timing ambiguity.",
            "Model probabilities are uncalibrated raw classifier scores and should be interpreted as estimated risk scores, not guaranteed real-world frequencies.",
            "Trained on a single static historical dataset (10,999 records) without live carrier, weather, or route telemetry.",
        ],
    }
    save_json(metadata, models_dir / "model_metadata.json")
    logger.info("Test evaluation complete: %s | Test ROC-AUC=%.4f | Test Acc=%.4f",
                best_name, test_metrics["roc_auc"], test_metrics["accuracy"])
    return metrics_payload


if __name__ == "__main__":
    evaluate_selected_model()
