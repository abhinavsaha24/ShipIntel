"""Master reproducible ML pipeline runner for ShipIntel."""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

from src.data.preprocess import run_preprocessing
from src.data.validate_data import validate_raw_dataset
from src.features.build_features import build_features_and_splits
from src.models.evaluate_model import evaluate_selected_model
from src.models.explain_model import explain_selected_model
from src.models.export_model import export_deployment_model
from src.models.train_model import train_and_select_models
from src.utils.helpers import load_config, resolve_path, setup_logger
from src.visualization.eda import run_eda


def sync_web_artifacts() -> None:
    """Copy generated deployment model, analytics JSON, and figures into web/public/."""
    logger = setup_logger("shipintel.sync")
    cfg = load_config()
    web_pub = resolve_path(cfg["paths"]["web_public_dir"])
    (web_pub / "models").mkdir(parents=True, exist_ok=True)
    (web_pub / "data").mkdir(parents=True, exist_ok=True)
    (web_pub / "figures").mkdir(parents=True, exist_ok=True)

    # Model artifacts for Vercel serverless & frontend
    shutil.copy2(
        resolve_path("models/deployment_model/model_export.json"),
        web_pub / "models/model_export.json",
    )
    shutil.copy2(
        resolve_path("models/model_metadata.json"),
        web_pub / "models/model_metadata.json",
    )
    shutil.copy2(
        resolve_path("models/feature_names.json"),
        web_pub / "models/feature_names.json",
    )

    # Reports & analytics JSON
    for name in [
        "analytics_summary.json",
        "metrics.json",
        "preprocessing_report.json",
        "feature_documentation.json",
        "feature_importance.json",
    ]:
        src = resolve_path(f"reports/{name}")
        if src.exists():
            shutil.copy2(src, web_pub / "data" / name)

    # Historical dataset for serverless shipment/dataset explorer (440 KB CSV)
    shutil.copy2(
        resolve_path("data/processed/cleaned_data.csv"),
        web_pub / "data/cleaned_data.csv",
    )

    # Figures
    fig_src = resolve_path("reports/figures")
    for fig_file in fig_src.glob("*.png"):
        shutil.copy2(fig_file, web_pub / "figures" / fig_file.name)

    logger.info("Synchronized model, data, and figure artifacts to %s", web_pub)


def main() -> int:
    logger = setup_logger("shipintel.pipeline")
    steps = [
        ("1. Validate raw dataset", validate_raw_dataset),
        ("2. Preprocess & audit data", run_preprocessing),
        ("3. Run Exploratory Data Analysis", run_eda),
        ("4. Engineer features & create splits", build_features_and_splits),
        ("5. Train & select best model", train_and_select_models),
        ("6. Evaluate selected model on test set", evaluate_selected_model),
        ("7. Compute model explanations", explain_selected_model),
        ("8. Export portable deployment model", export_deployment_model),
        ("9. Sync artifacts to web/public", sync_web_artifacts),
    ]

    for label, fn in steps:
        logger.info("=== %s ===", label)
        try:
            fn()
        except Exception as exc:
            logger.error("Pipeline failed at [%s]: %s", label, exc)
            return 1

    logger.info("=== ShipIntel ML pipeline completed successfully ===")
    return 0


if __name__ == "__main__":
    sys.exit(main())
