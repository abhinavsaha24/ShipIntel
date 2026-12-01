"""Independent feature ablation and ordering-bias / distribution-shift audit."""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import accuracy_score, brier_score_loss, f1_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from src.features.build_features import CATEGORICAL_FEATURES, NUMERICAL_FEATURES
from src.utils.helpers import load_config, load_json, resolve_path, save_json


def main() -> None:
    cfg = load_config()
    seed = int(cfg["project"]["random_seed"])
    target = cfg["data"]["target_column"]
    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    models_dir = resolve_path(cfg["paths"]["models_dir"])

    df_train = pd.read_csv(splits_dir / "train.csv")
    df_val = pd.read_csv(splits_dir / "validation.csv")
    df_test = pd.read_csv(splits_dir / "test.csv")

    best_model = joblib.load(models_dir / "best_model.pkl")
    preprocessor = joblib.load(models_dir / "preprocessor.pkl")
    full_cols = NUMERICAL_FEATURES + CATEGORICAL_FEATURES

    X_test_full = preprocessor.transform(df_test[full_cols])
    y_test = df_test[target].to_numpy()
    full_prob = best_model.predict_proba(X_test_full)[:, 1]
    full_pred = (full_prob >= 0.5).astype(int)

    # 1. Feature Ablation: Exclude discount_offered and discount_to_cost_ratio
    abl_num = [c for c in NUMERICAL_FEATURES if c not in ("discount_offered", "discount_to_cost_ratio")]
    abl_cols = abl_num + CATEGORICAL_FEATURES

    abl_prep = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), abl_num),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )
    X_tr_abl = abl_prep.fit_transform(df_train[abl_cols])
    y_train = df_train[target].to_numpy()
    X_val_abl = abl_prep.transform(df_val[abl_cols])
    y_val = df_val[target].to_numpy()
    X_te_abl = abl_prep.transform(df_test[abl_cols])

    params = best_model.get_params()
    abl_model = GradientBoostingClassifier(**params)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=seed)
    abl_cv = cross_val_score(abl_model, X_tr_abl, y_train, cv=cv, scoring="roc_auc", n_jobs=-1)
    abl_model.fit(X_tr_abl, y_train)

    abl_val_prob = abl_model.predict_proba(X_val_abl)[:, 1]
    abl_val_pred = (abl_val_prob >= 0.5).astype(int)
    abl_te_prob = abl_model.predict_proba(X_te_abl)[:, 1]
    abl_te_pred = (abl_te_prob >= 0.5).astype(int)

    # 2. Ordering-bias & Distribution-Shift Robustness Audit
    # A) Performance of deployed model across ID regimes (id <= 3135 vs id > 3135)
    mask_early = df_test["id"].to_numpy() <= 3135
    mask_late = ~mask_early

    # B) Performance across discount regimes (discount <= 10 vs discount > 10)
    mask_disc_lo = df_test["discount_offered"].to_numpy() <= 10
    mask_disc_hi = ~mask_disc_lo

    # C) Distribution-shift experiment: train ONLY on later regime (id > 3135) and evaluate on a
    #    held-out tail (id > 9000) vs early block (id <= 3135)
    df_all = pd.read_csv(resolve_path(cfg["paths"]["final_data"]))
    df_shift_train = df_all[(df_all["id"] > 3135) & (df_all["id"] <= 9000)]
    df_shift_tail = df_all[df_all["id"] > 9000]
    df_shift_early = df_all[df_all["id"] <= 3135]

    shift_prep = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERICAL_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )
    X_s_tr = shift_prep.fit_transform(df_shift_train[full_cols])
    y_s_tr = df_shift_train[target].to_numpy()
    shift_model = GradientBoostingClassifier(**params).fit(X_s_tr, y_s_tr)

    X_s_tail = shift_prep.transform(df_shift_tail[full_cols])
    y_s_tail = df_shift_tail[target].to_numpy()
    p_s_tail = shift_model.predict_proba(X_s_tail)[:, 1]

    X_s_early = shift_prep.transform(df_shift_early[full_cols])
    y_s_early = df_shift_early[target].to_numpy()
    p_s_early = shift_model.predict_proba(X_s_early)[:, 1]

    # 3. Probability Calibration (Brier Score)
    brier_full = float(brier_score_loss(y_test, full_prob))
    brier_abl = float(brier_score_loss(y_test, abl_te_prob))

    report = {
        "ablation_experiment": {
            "full_model": {
                "features": full_cols,
                "test_roc_auc": round(float(roc_auc_score(y_test, full_prob)), 4),
                "test_accuracy": round(float(accuracy_score(y_test, full_pred)), 4),
                "test_f1": round(float(f1_score(y_test, full_pred)), 4),
                "test_brier_score": round(brier_full, 4),
            },
            "without_discount": {
                "excluded": ["discount_offered", "discount_to_cost_ratio"],
                "cv_roc_auc_mean": round(float(np.mean(abl_cv)), 4),
                "cv_roc_auc_std": round(float(np.std(abl_cv)), 4),
                "val_roc_auc": round(float(roc_auc_score(y_val, abl_val_prob)), 4),
                "val_accuracy": round(float(accuracy_score(y_val, abl_val_pred)), 4),
                "val_f1": round(float(f1_score(y_val, abl_val_pred)), 4),
                "test_roc_auc": round(float(roc_auc_score(y_test, abl_te_prob)), 4),
                "test_accuracy": round(float(accuracy_score(y_test, abl_te_pred)), 4),
                "test_f1": round(float(f1_score(y_test, abl_te_pred)), 4),
                "test_brier_score": round(brier_abl, 4),
            },
            "delta_test_roc_auc": round(
                float(roc_auc_score(y_test, abl_te_prob) - roc_auc_score(y_test, full_prob)), 4
            ),
        },
        "ordering_bias_and_distribution_shift": {
            "test_id_le_3135": {
                "count": int(mask_early.sum()),
                "actual_delay_rate": round(float(y_test[mask_early].mean()), 4),
                "accuracy": round(float(accuracy_score(y_test[mask_early], full_pred[mask_early])), 4),
                "roc_auc_note": "Single class (all 1s) in id <= 3135; ROC-AUC undefined.",
            },
            "test_id_gt_3135": {
                "count": int(mask_late.sum()),
                "actual_delay_rate": round(float(y_test[mask_late].mean()), 4),
                "accuracy": round(float(accuracy_score(y_test[mask_late], full_pred[mask_late])), 4),
                "roc_auc": round(float(roc_auc_score(y_test[mask_late], full_prob[mask_late])), 4),
                "f1": round(float(f1_score(y_test[mask_late], full_pred[mask_late])), 4),
            },
            "test_discount_le_10": {
                "count": int(mask_disc_lo.sum()),
                "actual_delay_rate": round(float(y_test[mask_disc_lo].mean()), 4),
                "accuracy": round(float(accuracy_score(y_test[mask_disc_lo], full_pred[mask_disc_lo])), 4),
                "roc_auc": round(float(roc_auc_score(y_test[mask_disc_lo], full_prob[mask_disc_lo])), 4),
            },
            "test_discount_gt_10": {
                "count": int(mask_disc_hi.sum()),
                "actual_delay_rate": round(float(y_test[mask_disc_hi].mean()), 4),
                "accuracy": round(float(accuracy_score(y_test[mask_disc_hi], full_pred[mask_disc_hi])), 4),
            },
            "temporal_shift_train_3136_to_9000": {
                "train_count": int(len(df_shift_train)),
                "tail_gt_9000_count": int(len(df_shift_tail)),
                "tail_gt_9000_roc_auc": round(float(roc_auc_score(y_s_tail, p_s_tail)), 4),
                "tail_gt_9000_accuracy": round(float(accuracy_score(y_s_tail, (p_s_tail >= 0.5).astype(int))), 4),
                "early_le_3135_count": int(len(df_shift_early)),
                "early_le_3135_accuracy": round(float(accuracy_score(y_s_early, (p_s_early >= 0.5).astype(int))), 4),
            },
        },
    }

    save_json(report, resolve_path(cfg["paths"]["reports_dir"]) / "ablation_and_robustness.json")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
