"""Model training, cross-validation, and validation-based selection for ShipIntel."""

from __future__ import annotations

import time
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import RandomizedSearchCV, StratifiedKFold, cross_val_score
from xgboost import XGBClassifier

from src.features.build_features import CATEGORICAL_FEATURES, NUMERICAL_FEATURES, check_no_leakage
from src.utils.helpers import load_config, resolve_path, save_json, setup_logger


def compute_classification_metrics(
    y_true: np.ndarray, y_pred: np.ndarray, y_prob: np.ndarray
) -> dict[str, Any]:
    """Compute comprehensive binary classification metrics."""
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "macro_f1": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "weighted_f1": round(float(f1_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "average_precision": round(float(average_precision_score(y_true, y_prob)), 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred).tolist(),
    }


def train_and_select_models() -> dict[str, Any]:
    """Train Dummy, LogisticRegression, RandomForest, GradientBoosting, and XGBoost."""
    logger = setup_logger("shipintel.train")
    cfg = load_config()
    seed = int(cfg["project"]["random_seed"])
    target_col = cfg["data"]["target_column"]

    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    models_dir = resolve_path(cfg["paths"]["models_dir"])
    reports_dir = resolve_path(cfg["paths"]["reports_dir"])

    df_train = pd.read_csv(splits_dir / "train.csv")
    df_val = pd.read_csv(splits_dir / "validation.csv")

    feature_cols = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
    check_no_leakage(feature_cols)

    preprocessor = joblib.load(models_dir / "preprocessor.pkl")
    X_train = preprocessor.transform(df_train[feature_cols])
    y_train = df_train[target_col].to_numpy()
    X_val = preprocessor.transform(df_val[feature_cols])
    y_val = df_val[target_col].to_numpy()

    cv = StratifiedKFold(n_splits=int(cfg["training"]["cv_folds"]), shuffle=True, random_state=seed)

    candidates = [
        {
            "name": "Dummy Classifier",
            "estimator": DummyClassifier(strategy="most_frequent"),
            "param_dist": None,
        },
        {
            "name": "Logistic Regression",
            "estimator": LogisticRegression(max_iter=1000, random_state=seed),
            "param_dist": {
                "C": [0.05, 0.1, 0.5, 1.0, 5.0, 10.0],
                "class_weight": [None, "balanced"],
            },
        },
        {
            "name": "Random Forest",
            "estimator": RandomForestClassifier(random_state=seed, n_jobs=-1),
            "param_dist": {
                "n_estimators": [100, 150, 200],
                "max_depth": [5, 7, 10, 14, None],
                "min_samples_leaf": [2, 5, 10],
                "class_weight": [None, "balanced"],
            },
        },
        {
            "name": "Gradient Boosting",
            "estimator": GradientBoostingClassifier(random_state=seed),
            "param_dist": {
                "n_estimators": [80, 120, 160],
                "learning_rate": [0.03, 0.05, 0.1],
                "max_depth": [2, 3, 4],
                "subsample": [0.8, 1.0],
            },
        },
        {
            "name": "XGBoost",
            "estimator": XGBClassifier(
                random_state=seed,
                eval_metric="logloss",
                n_jobs=1,
                tree_method="hist",
            ),
            "param_dist": {
                "n_estimators": [80, 120, 160],
                "learning_rate": [0.03, 0.05, 0.1],
                "max_depth": [2, 3, 4, 5],
                "subsample": [0.8, 1.0],
                "colsample_bytree": [0.8, 1.0],
            },
        },
    ]

    results: list[dict[str, Any]] = []
    fitted_models: dict[str, Any] = {}

    for spec in candidates:
        name = spec["name"]
        logger.info("Training %s...", name)
        t0 = time.perf_counter()

        if spec["param_dist"] is None:
            model = spec["estimator"]
            model.fit(X_train, y_train)
            best_params = {"strategy": "most_frequent"}
        else:
            search = RandomizedSearchCV(
                estimator=spec["estimator"],
                param_distributions=spec["param_dist"],
                n_iter=10,
                scoring="roc_auc",
                cv=cv,
                random_state=seed,
                n_jobs=-1,
                refit=True,
            )
            search.fit(X_train, y_train)
            model = search.best_estimator_
            best_params = search.best_params_

        train_time = time.perf_counter() - t0

        cv_scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="roc_auc", n_jobs=-1)

        t_pred0 = time.perf_counter()
        val_pred = model.predict(X_val)
        val_prob = model.predict_proba(X_val)[:, 1]
        pred_time = time.perf_counter() - t_pred0

        val_metrics = compute_classification_metrics(y_val, val_pred, val_prob)
        entry = {
            "model_name": name,
            "best_params": best_params,
            "cv_roc_auc_mean": round(float(np.mean(cv_scores)), 4),
            "cv_roc_auc_std": round(float(np.std(cv_scores)), 4),
            "train_time_sec": round(train_time, 3),
            "validation_predict_time_sec": round(pred_time, 4),
            "validation_metrics": val_metrics,
        }
        results.append(entry)
        fitted_models[name] = model
        logger.info(
            "  %s -> Val ROC-AUC=%.4f | Val F1=%.4f | Val Acc=%.4f | CV ROC-AUC=%.4f±%.4f",
            name,
            val_metrics["roc_auc"],
            val_metrics["f1"],
            val_metrics["accuracy"],
            entry["cv_roc_auc_mean"],
            entry["cv_roc_auc_std"],
        )

    # Select best non-baseline model on validation ROC-AUC (tie-break: validation F1)
    eligible = [r for r in results if r["model_name"] != "Dummy Classifier"]
    best_entry = max(
        eligible,
        key=lambda r: (r["validation_metrics"]["roc_auc"], r["validation_metrics"]["f1"]),
    )
    best_name = best_entry["model_name"]
    best_model = fitted_models[best_name]

    joblib.dump(best_model, models_dir / "best_model.pkl")
    for name, mdl in fitted_models.items():
        slug = name.lower().replace(" ", "_")
        joblib.dump(mdl, models_dir / f"{slug}.pkl")

    payload = {
        "selected_model": best_name,
        "selection_criterion": "validation_roc_auc (tie-breaker: validation_f1)",
        "random_seed": seed,
        "train_samples": int(len(df_train)),
        "validation_samples": int(len(df_val)),
        "candidates": results,
    }
    save_json(payload, reports_dir / "training_results.json")
    logger.info("Selected best model: %s (saved to %s)", best_name, models_dir / "best_model.pkl")
    return payload


if __name__ == "__main__":
    train_and_select_models()
