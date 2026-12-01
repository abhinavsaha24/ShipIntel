"""Export fitted preprocessor and selected model to portable JSON for Vercel TypeScript inference."""

from __future__ import annotations

from typing import Any

import joblib
import numpy as np
import pandas as pd

from src.features.build_features import CATEGORICAL_FEATURES, NUMERICAL_FEATURES
from src.utils.helpers import load_config, load_json, resolve_path, save_json, setup_logger


def _export_sklearn_tree(tree_obj: Any) -> dict[str, Any]:
    """Serialize a scikit-learn DecisionTreeRegressor/Classifier internal tree."""
    t = tree_obj.tree_
    return {
        "children_left": t.children_left.tolist(),
        "children_right": t.children_right.tolist(),
        "feature": t.feature.tolist(),
        "threshold": [round(float(x), 8) for x in t.threshold.tolist()],
        "value": [round(float(v[0][0]), 8) for v in t.value],
    }


def export_deployment_model() -> dict[str, Any]:
    """Export preprocessor + best_model to models/deployment_model/model_export.json and verify parity."""
    logger = setup_logger("shipintel.export")
    cfg = load_config()
    models_dir = resolve_path(cfg["paths"]["models_dir"])
    deploy_dir = resolve_path(cfg["paths"]["deployment_model_dir"])
    splits_dir = resolve_path(cfg["paths"]["splits_dir"])
    deploy_dir.mkdir(parents=True, exist_ok=True)

    preprocessor = joblib.load(models_dir / "preprocessor.pkl")
    best_model = joblib.load(models_dir / "best_model.pkl")
    metadata = load_json(models_dir / "model_metadata.json")
    model_name = metadata["model_name"]

    scaler = preprocessor.named_transformers_["num"]
    ohe = preprocessor.named_transformers_["cat"]

    export_payload: dict[str, Any] = {
        "model_name": model_name,
        "model_version": metadata["model_version"],
        "prediction_threshold": metadata["prediction_threshold"],
        "risk_bands": cfg["risk_bands"],
        "target_mapping": metadata["target_mapping"],
        "preprocessor": {
            "numerical_features": NUMERICAL_FEATURES,
            "scaler_mean": [round(float(x), 8) for x in scaler.mean_.tolist()],
            "scaler_scale": [round(float(x), 8) for x in scaler.scale_.tolist()],
            "categorical_features": CATEGORICAL_FEATURES,
            "ohe_categories": [[str(c) for c in cats.tolist()] for cats in ohe.categories_],
            "encoded_feature_names": list(preprocessor.get_feature_names_out()),
        },
    }

    if hasattr(best_model, "estimators_") and hasattr(best_model, "learning_rate"):
        # GradientBoostingClassifier
        init_raw = float(best_model._raw_predict_init(np.zeros((1, len(export_payload["preprocessor"]["encoded_feature_names"]))))[0, 0])
        trees = [_export_sklearn_tree(est[0]) for est in best_model.estimators_]
        export_payload["model_type"] = "gradient_boosting"
        export_payload["model_params"] = {
            "init_raw": round(init_raw, 8),
            "learning_rate": float(best_model.learning_rate),
            "trees": trees,
        }
    elif hasattr(best_model, "estimators_"):
        # RandomForestClassifier
        trees = []
        for est in best_model.estimators_:
            t = est.tree_
            # Leaf class 1 probability = value[node][0][1] / sum(value[node][0])
            probs = []
            for v in t.value:
                s = float(v[0][0] + v[0][1])
                probs.append(round(float(v[0][1] / s) if s > 0 else 0.5, 8))
            trees.append({
                "children_left": t.children_left.tolist(),
                "children_right": t.children_right.tolist(),
                "feature": t.feature.tolist(),
                "threshold": [round(float(x), 8) for x in t.threshold.tolist()],
                "value": probs,
            })
        export_payload["model_type"] = "random_forest"
        export_payload["model_params"] = {"trees": trees}
    elif hasattr(best_model, "coef_"):
        # LogisticRegression
        export_payload["model_type"] = "logistic_regression"
        export_payload["model_params"] = {
            "coef": [round(float(x), 8) for x in best_model.coef_[0].tolist()],
            "intercept": round(float(best_model.intercept_[0]), 8),
        }
    else:
        raise ValueError(f"Unsupported model type for portable JSON export: {type(best_model)}")

    out_path = deploy_dir / "model_export.json"
    save_json(export_payload, out_path)

    # Verify Python-to-exported-JSON parity on the entire test set (1,650 records)
    df_test = pd.read_csv(splits_dir / "test.csv")
    feature_cols = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
    X_test = preprocessor.transform(df_test[feature_cols])
    py_probs = best_model.predict_proba(X_test)[:, 1]
    py_preds = (py_probs >= 0.5).astype(int)

    # Evaluate exported JSON in pure Python to confirm exact serialization
    exp_probs = _eval_exported_batch(export_payload, df_test)
    exp_preds = (exp_probs >= 0.5).astype(int)
    max_diff = float(np.max(np.abs(py_probs - exp_probs)))
    class_matches = int(np.sum(py_preds == exp_preds))

    logger.info(
        "Exported %s to %s (%.1f KB) | Parity on %d test rows: %d/%d class match, max prob diff=%.2e",
        model_name,
        out_path,
        out_path.stat().st_size / 1024.0,
        len(df_test),
        class_matches,
        len(df_test),
        max_diff,
    )
    assert class_matches == len(df_test), "Exported model class mismatch!"
    assert max_diff < 1e-4, f"Exported probability diff too large: {max_diff}"
    return export_payload


def _eval_tree(tree: dict[str, Any], x: np.ndarray) -> float:
    node = 0
    cl = tree["children_left"]
    cr = tree["children_right"]
    feat = tree["feature"]
    thresh = tree["threshold"]
    while cl[node] != -1:
        if x[feat[node]] <= thresh[node]:
            node = cl[node]
        else:
            node = cr[node]
    return float(tree["value"][node])


def _eval_exported_batch(payload: dict[str, Any], df: pd.DataFrame) -> np.ndarray:
    prep = payload["preprocessor"]
    num_cols = prep["numerical_features"]
    means = np.array(prep["scaler_mean"], dtype=float)
    scales = np.array(prep["scaler_scale"], dtype=float)
    X_num = (df[num_cols].to_numpy(dtype=float) - means) / scales

    cat_parts = []
    for col, cats in zip(prep["categorical_features"], prep["ohe_categories"]):
        vals = df[col].astype(str).to_numpy()
        ohe_mat = np.zeros((len(df), len(cats)), dtype=float)
        cat_idx = {c: i for i, c in enumerate(cats)}
        for r_i, v in enumerate(vals):
            if v in cat_idx:
                ohe_mat[r_i, cat_idx[v]] = 1.0
        cat_parts.append(ohe_mat)

    X = np.hstack([X_num] + cat_parts)
    mtype = payload["model_type"]
    params = payload["model_params"]
    probs = np.zeros(len(df), dtype=float)

    if mtype == "gradient_boosting":
        init_raw = params["init_raw"]
        lr = params["learning_rate"]
        trees = params["trees"]
        for i in range(len(df)):
            raw = init_raw + lr * sum(_eval_tree(t, X[i]) for t in trees)
            probs[i] = 1.0 / (1.0 + np.exp(-raw))
    elif mtype == "random_forest":
        trees = params["trees"]
        for i in range(len(df)):
            probs[i] = np.mean([_eval_tree(t, X[i]) for t in trees])
    elif mtype == "logistic_regression":
        coef = np.array(params["coef"], dtype=float)
        intercept = float(params["intercept"])
        raw = X @ coef + intercept
        probs = 1.0 / (1.0 + np.exp(-raw))
    return probs


if __name__ == "__main__":
    export_deployment_model()
