"""Generate the 4 academic Jupyter notebooks for ShipIntel."""

from __future__ import annotations

from pathlib import Path
import nbformat as nbf


def make_nb(cells: list[tuple[str, str]]) -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook()
    nb.cells = [
        nbf.v4.new_markdown_cell(src) if kind == "md" else nbf.v4.new_code_cell(src)
        for kind, src in cells
    ]
    return nb


def main() -> None:
    nb_dir = Path("notebooks")
    nb_dir.mkdir(exist_ok=True)

    nb1 = make_nb([
        ("md", "# 01 — Dataset Analysis\nExploratory audit of `data/raw/Train.csv`."),
        ("code", "import pandas as pd\ndf = pd.read_csv('../data/raw/Train.csv')\nprint('Shape:', df.shape)\ndf.head()"),
        ("code", "print('Missing values:\\n', df.isnull().sum())\nprint('\\nDuplicates:', df.duplicated().sum())\nprint('\\nTarget distribution:\\n', df['Reached.on.Time_Y.N'].value_counts(normalize=True))"),
        ("code", "df.describe().T"),
    ])
    nbf.write(nb1, nb_dir / "01_dataset_analysis.ipynb")

    nb2 = make_nb([
        ("md", "# 02 — Data Preprocessing & Feature Engineering\nUses `src.data.preprocess` and `src.features.build_features`."),
        ("code", "import sys; sys.path.append('..')\nfrom src.data.preprocess import run_preprocessing\nfrom src.features.build_features import build_features_and_splits\nprep_report = run_preprocessing()\nfeat_report = build_features_and_splits()\nfeat_report"),
    ])
    nbf.write(nb2, nb_dir / "02_data_preprocessing.ipynb")

    nb3 = make_nb([
        ("md", "# 03 — Model Training & Cross-Validation\nCompares Dummy, Logistic Regression, Random Forest, Gradient Boosting, and XGBoost."),
        ("code", "import sys; sys.path.append('..')\nfrom src.models.train_model import train_and_select_models\ntrain_res = train_and_select_models()\ntrain_res['selected_model'], [(c['model_name'], c['validation_metrics']['roc_auc']) for c in train_res['candidates']]"),
    ])
    nbf.write(nb3, nb_dir / "03_model_training.ipynb")

    nb4 = make_nb([
        ("md", "# 04 — Final Model Evaluation & Explainability\nEvaluates the selected model on the untouched test split."),
        ("code", "import sys; sys.path.append('..')\nfrom src.models.evaluate_model import evaluate_selected_model\nfrom src.models.explain_model import explain_selected_model\nmetrics = evaluate_selected_model()\nimp = explain_selected_model()\nmetrics['test_evaluation']['metrics']"),
    ])
    nbf.write(nb4, nb_dir / "04_model_evaluation.ipynb")
    print("Generated 4 Jupyter notebooks in notebooks/.")


if __name__ == "__main__":
    main()
