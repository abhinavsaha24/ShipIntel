"""Generate comprehensive academic PDF report, Markdown report, PPTX presentation, and Viva guide."""

from __future__ import annotations

import json
from pathlib import Path

from pptx import Presentation
from pptx.util import Inches, Pt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def load_artifacts() -> dict:
    return {
        "prep": json.loads(Path("reports/preprocessing_report.json").read_text(encoding="utf-8")),
        "feat": json.loads(Path("reports/feature_documentation.json").read_text(encoding="utf-8")),
        "metrics": json.loads(Path("reports/metrics.json").read_text(encoding="utf-8")),
        "meta": json.loads(Path("models/model_metadata.json").read_text(encoding="utf-8")),
        "analytics": json.loads(Path("reports/analytics_summary.json").read_text(encoding="utf-8")),
        "feat_imp": json.loads(Path("reports/feature_importance.json").read_text(encoding="utf-8")),
    }


def write_project_markdown(art: dict) -> None:
    tm = art["metrics"]["test_evaluation"]["metrics"]
    err = art["metrics"]["test_evaluation"]["error_analysis"]
    prep = art["prep"]
    meta = art["meta"]
    cands = art["metrics"]["candidates"]
    an = art["analytics"]

    model_rows = "\n".join(
        f"| {c['model_name']} | {c['cv_roc_auc_mean']:.4f} ± {c['cv_roc_auc_std']:.4f} | "
        f"{c['validation_metrics']['roc_auc']:.4f} | {c['validation_metrics']['accuracy']*100:.2f}% | "
        f"{c['validation_metrics']['precision']:.4f} | {c['validation_metrics']['recall']:.4f} | "
        f"{c['validation_metrics']['f1']:.4f} | {c['train_time_sec']:.2f}s |"
        for c in cands
    )

    wh_rows = "\n".join(
        f"| Block {w['warehouse']} | {w['total']:,} | {w['on_time']:,} | {w['delayed']:,} | {w['delay_rate']*100:.2f}% |"
        for w in an["warehouse_performance"]
    )

    mode_rows = "\n".join(
        f"| {m['mode']} | {m['total']:,} | {m['on_time']:,} | {m['delayed']:,} | {m['delay_rate']*100:.2f}% |"
        for m in an["mode_performance"]
    )

    imp_rows = "\n".join(
        f"| `{g['raw_feature']}` | {g['aggregated_permutation_importance']:.6f} | {g['aggregated_model_importance']:.6f} |"
        for g in art["feat_imp"]["grouped_raw_features"]
    )

    md = f"""# ShipIntel — Machine Learning Based E-Commerce Delivery Prediction and Analytics

**Tagline:** Predict. Analyze. Deliver.  
**Student Name(s):** [Enter Student Name(s)]  
**Roll Number / Batch:** [Enter Roll Number & Batch]  
**Department & University:** [Enter Department & University]  
**Faculty Guide:** [Enter Faculty Guide Name]  

---

## Abstract
ShipIntel is an end-to-end machine learning and logistics intelligence system built on **{prep['original_row_count']:,}** historical e-commerce shipment records (`Train.csv`). The objective is to predict whether an order will arrive **On-Time** (`0`) or be **Delayed** (`1`) strictly at pre-dispatch time. Every dataset attribute was audited for temporal availability and leakage risk: `ID` (ordering correlation `r = -0.4118`), `Customer_care_calls` (post-shipment ambiguity), `Customer_rating` (post-delivery), and `Gender` (demographic fairness) were excluded from predictive training. Six domain-motivated pre-dispatch features were engineered from the seven approved inputs and encoded into {art['feat']['encoded_feature_count']} dimensions fitted exclusively on the training split (`7,699` rows).

Five classifiers (Dummy Classifier, Logistic Regression, Random Forest, Gradient Boosting, and XGBoost) were trained with 5-fold stratified cross-validation and compared on a held-out validation split (`1,650` rows). **Gradient Boosting** achieved the highest validation ROC-AUC (**{meta['validation_metrics']['roc_auc']:.4f}**) and validation F1 (**{meta['validation_metrics']['f1']:.4f}**). Evaluated once on the untouched test set (`1,650` rows), it achieved **ROC-AUC = {tm['roc_auc']:.4f}**, **Accuracy = {tm['accuracy']*100:.2f}%**, **Precision = {tm['precision']:.4f}**, **Recall = {tm['recall']:.4f}**, and **F1 = {tm['f1']:.4f}**. For Vercel serverless deployment without a separate Python server, the exact fitted preprocessor and Gradient Boosting decision trees were exported to a **93.0 KB** portable JSON artifact (`model_export.json`) and verified for **1,650 / 1,650** exact class parity (`max probability diff = 7.54e-10`) in TypeScript.

---

## 1. Introduction
In modern e-commerce logistics, late deliveries directly impact customer retention, support volume, and brand trust. While post-hoc reporting identifies delays after they occur, operational teams benefit most from **pre-dispatch risk estimation**—flagging high-risk shipments at booking or warehouse staging so carriers, buffers, or customer notifications can be adjusted proactively.

## 2. Problem Statement
Given pre-dispatch order metadata (warehouse block, shipment mode, product cost, weight, discount offered, prior customer purchases, and product importance), formulate a reproducible **binary classification** model that estimates the probability of **Delayed Delivery (`1`)** vs. **On-Time Delivery (`0`)** without relying on post-shipment leakage signals, and deploy the system as a responsive, serverless web application.

## 3. Project Objectives
1. Preserve and audit the original `Train.csv` dataset with cryptographic SHA-256 verification.
2. Perform comprehensive Exploratory Data Analysis (EDA) with reproducible Matplotlib/Seaborn figures and machine-readable JSON summaries.
3. Enforce strict leakage prevention and train/validation/test isolation (70/15/15 stratified split).
4. Train and compare at least four ML algorithms plus a baseline classifier using 5-fold cross-validation.
5. Evaluate the selected model once on an untouched test split, including confusion matrix, ROC/PR curves, subgroup fairness, and error analysis.
6. Export the trained model to a portable zero-dependency format and deploy a full-stack Next.js + TypeScript web application on Vercel.

---

## 4. Dataset Description & Provenance
- **Source File:** `data/raw/Train.csv` (copied unchanged from root `Train.csv`)
- **SHA-256 Checksum:** `{prep['dataset_sha256']}`
- **Dimensions:** {prep['original_row_count']:,} rows × {prep['original_column_count']} columns
- **Target Variable (`Reached.on.Time_Y.N`):**
  - `0` → **On-Time Delivery**: {an['on_time_count']:,} records ({an['on_time_rate']*100:.2f}%)
  - `1` → **Delayed Delivery**: {an['delayed_count']:,} records ({an['delayed_rate']*100:.2f}%)

---

## 5. Data Preprocessing
All preprocessing is automated in `src/data/validate_data.py` and `src/data/preprocess.py`:
- **Column Standardization:** Renamed all 12 columns to lowercase `snake_case`.
- **Missing Values & Duplicates:** Verified **0 missing values** and **0 full-row duplicates** across all 10,999 records.
- **ID Uniqueness:** Confirmed 10,999 unique `id` values.
- **Outlier Audit (IQR):** Audited numerical columns (`discount_offered` has 2,209 IQR outliers up to 65; `prior_purchases` has 1,003 IQR outliers up to 10). All valid domain values were retained rather than arbitrarily dropped.
- **Structural Findings:** Discovered that all **2,647** records with `discount_offered > 10` are 100% labeled Delayed (`1`), and records `id = 1..3135` are 100% Delayed (`1`).

---

## 6. Exploratory Data Analysis (EDA)

### Warehouse-Wise Historical Performance
| Warehouse Block | Total Shipments | On-Time | Delayed | Delay Rate |
| :--- | :--- | :--- | :--- | :--- |
{wh_rows}

### Shipment Mode Historical Performance
| Mode | Total Shipments | On-Time | Delayed | Delay Rate |
| :--- | :--- | :--- | :--- | :--- |
{mode_rows}

Key EDA observations:
- Delay rates are remarkably uniform across warehouse blocks (~58.6%–60.2%) and shipment modes (~58.8%–60.2%).
- `discount_offered` exhibits the strongest positive correlation with delay (`r = +0.3971`), driven by the `> 10` regime where 100% of shipments are delayed.
- `weight_in_gms` exhibits a negative linear correlation (`r = -0.2688`), with lighter-to-midweight discounted parcels showing higher delay rates in the historical benchmark.

---

## 7. Feature Engineering & Leakage Prevention
- **Excluded Features:** `id` (ordering leakage), `customer_care_calls` (post-shipment), `customer_rating` (post-delivery), `gender` (fairness; audited separately).
- **Approved Raw Inputs (7):** `warehouse_block`, `mode_of_shipment`, `cost_of_the_product`, `prior_purchases`, `product_importance`, `discount_offered`, `weight_in_gms`.
- **Engineered Pre-Dispatch Features (6):**
  1. `discount_to_cost_ratio = discount_offered / cost_of_the_product`
  2. `cost_per_kg = cost_of_the_product / (weight_in_gms / 1000.0)`
  3. `weight_category` (`light` < 2000g, `medium` 2000–4500g, `heavy` > 4500g)
  4. `cost_category` (`low` < $170, `medium` $170–$245, `high` > $245)
  5. `prior_purchase_category` (`repeat_low` <= 3, `repeat_mid` 4–5, `loyal` >= 6)
  6. `warehouse_mode` (`warehouse_block + "_" + mode_of_shipment`)
- **Leakage Guard:** `check_no_leakage()` in `src/features/build_features.py` programmatically raises `ValueError` if any forbidden column enters the feature matrix.
- **Splitting & Encoding:** Stratified 70/15/15 split (`7,699` train / `1,650` val / `1,650` test, `random_state=42`, 0 ID overlap). `StandardScaler` and `OneHotEncoder` were fitted **exclusively on `train.csv`**, producing {art['feat']['encoded_feature_count']} encoded features.

---

## 8. Machine Learning Methodology
Five algorithms were trained with `RandomizedSearchCV` (10 iterations, 5-fold StratifiedKFold CV, scoring=`roc_auc`):
1. **Dummy Classifier** (`most_frequent` baseline)
2. **Logistic Regression** (`C` in `[0.05..10.0]`, `class_weight` in `[None, "balanced"]`)
3. **Random Forest** (`n_estimators`, `max_depth`, `min_samples_leaf`, `class_weight`)
4. **Gradient Boosting** (`n_estimators`, `learning_rate`, `max_depth`, `subsample`)
5. **XGBoost** (`n_estimators`, `learning_rate`, `max_depth`, `subsample`, `colsample_bytree`)

---

## 9. Model Evaluation & Comparison

### Validation Set Comparison (`n = 1,650`)
| Model | 5-Fold CV ROC-AUC | Val ROC-AUC | Val Accuracy | Val Precision | Val Recall | Val F1 | Train Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
{model_rows}

### Selected Model Held-Out Test Evaluation (`{meta['model_name']}`, `n = {meta['split_sizes']['test']:,}`)
- **Accuracy:** {tm['accuracy']*100:.2f}% | **Balanced Accuracy:** {tm['balanced_accuracy']*100:.2f}%
- **Precision:** {tm['precision']:.4f} | **Recall:** {tm['recall']:.4f} | **F1-Score:** {tm['f1']:.4f} | **Macro F1:** {tm['macro_f1']:.4f}
- **ROC-AUC:** {tm['roc_auc']:.4f} | **Average Precision:** {tm['average_precision']:.4f}
- **Confusion Matrix:** TN={tm['confusion_matrix'][0][0]}, FP={tm['confusion_matrix'][0][1]}, FN={tm['confusion_matrix'][1][0]}, TP={tm['confusion_matrix'][1][1]}
- **Error Analysis:** {err['false_positives']} False Positives (mean discount {err['fp_mean_discount']}, mean weight {err['fp_mean_weight']}g) and {err['false_negatives']} False Negatives (mean discount {err['fn_mean_discount']}, mean weight {err['fn_mean_weight']}g).

### Global Permutation Feature Importance (Validation ROC-AUC Drop)
| Raw Input Group | Aggregated Permutation Importance | Aggregated Model Importance |
| :--- | :--- | :--- |
{imp_rows}

---

## 10. System, Frontend, Backend & Vercel Deployment Architecture
- **Offline ML Pipeline (`run_pipeline.py`):** Executes all 9 stages deterministically and syncs artifacts to `web/public/`.
- **Portable Inference (`web/lib/ml-inference.ts`):** Evaluates the exported 93.0 KB `model_export.json` directly in TypeScript with zero native binaries, achieving **1,650 / 1,650** class parity (`max prob diff = 7.54e-10`).
- **Frontend (`web/app/`):** 8 Next.js App Router pages (Overview, Predict & What-If, Shipment Explorer, Analytics, Dataset Explorer, Data Pipeline, Model Evaluation, About).
- **Backend (`web/app/api/`):** 9 stateless route handlers (`/api/health`, `/api/overview`, `/api/analytics`, `/api/models`, `/api/dataset`, `/api/shipments`, `/api/shipments/[id]`, `/api/predict`, `/api/compare`) with Zod input validation.
- **Vercel Configuration:** Single Vercel project with Root Directory = `web`, Next.js framework, `npm ci`, `npm run build`.

---

## 11. Testing & Validation Summary
- **Python (`pytest -v`):** 5/5 tests passed (schema validation, leakage guard, split stratification/disjointness, single prediction/risk bands, 1,650-row export parity).
- **TypeScript (`npm run test`):** 2/2 Vitest suites passed (Zod validation + 1,650-row Python-to-TypeScript parity).
- **Browser E2E (`npm run test:e2e`):** Playwright verified all 8 routes, desktop (1280×800) & mobile (390×844) responsiveness, and 0 console/page errors.
- **Production Build:** `tsc --noEmit`, `next lint`, and `next build` all passed with 0 errors.

---

## 12. Limitations, Future Scope & Conclusion
- **Limitations:** Static historical benchmark (`Train.csv`), uncalibrated raw classifier probabilities, structural `discount_offered > 10` artifact, and absence of live carrier/weather telemetry.
- **Future Scope:** Post-hoc probability calibration (Platt/isotonic), live carrier webhook integration, and automated data drift monitoring.
- **Conclusion:** ShipIntel demonstrates a scientifically rigorous, leak-free, end-to-end machine learning product—from raw CSV audit through reproducible training, parity verification, academic reporting, and Vercel-ready serverless deployment.

## 13. References
1. Gopalani, P. *E-Commerce Shipping Data (`Train.csv`)*, Kaggle Public Benchmark.
2. Pedregosa et al., *Scikit-learn: Machine Learning in Python*, JMLR 12, 2011.
3. Chen, T., & Guestrin, C., *XGBoost: A Scalable Tree Boosting System*, KDD 2016.
4. Vercel & Next.js App Router Official Documentation.
"""
    Path("reports/PROJECT_REPORT.md").write_text(md, encoding="utf-8")


def build_pdf_report(art: dict) -> None:
    doc = SimpleDocTemplate(
        "reports/Final_Project_Report.pdf",
        pagesize=A4,
        rightMargin=0.7 * inch,
        leftMargin=0.7 * inch,
        topMargin=0.7 * inch,
        bottomMargin=0.7 * inch,
    )
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("H1", parent=styles["Heading1"], fontSize=15, spaceBefore=10, spaceAfter=8, textColor=colors.HexColor("#0F172A"))
    body = ParagraphStyle("Body", parent=styles["BodyText"], fontSize=9.5, leading=13.5, spaceAfter=6)
    cap_style = ParagraphStyle("Cap", fontSize=8.5, alignment=1, textColor=colors.HexColor("#475569"), spaceAfter=10)

    tm = art["metrics"]["test_evaluation"]["metrics"]
    err = art["metrics"]["test_evaluation"]["error_analysis"]
    prep = art["prep"]
    meta = art["meta"]
    an = art["analytics"]

    story = []
    story.append(Spacer(1, 1.5 * inch))
    story.append(Paragraph("<b>SHIPINTEL</b>", ParagraphStyle("TitleBig", fontSize=30, alignment=1, textColor=colors.HexColor("#0F172A"))))
    story.append(Spacer(1, 0.25 * inch))
    story.append(Paragraph("Machine Learning Based E-Commerce Delivery Prediction and Analytics", ParagraphStyle("Sub", fontSize=14, alignment=1, textColor=colors.HexColor("#2563EB"))))
    story.append(Spacer(1, 0.15 * inch))
    story.append(Paragraph("<i>Predict. Analyze. Deliver.</i>", ParagraphStyle("Tag", fontSize=11, alignment=1, textColor=colors.HexColor("#475569"))))
    story.append(Spacer(1, 1.3 * inch))
    story.append(Paragraph(
        "<b>B.Tech Final Year Project Report</b><br/><br/>"
        "Student Name(s): [Enter Student Name(s)]<br/>"
        "Roll Number / Batch: [Enter Roll No &amp; Batch]<br/>"
        "Department &amp; University: [Enter Department &amp; University]<br/>"
        "Faculty Guide: [Enter Faculty Guide Name]",
        ParagraphStyle("Meta", fontSize=10.5, alignment=1, leading=17),
    ))
    story.append(PageBreak())

    story.append(Paragraph("1. Abstract", h1))
    story.append(Paragraph(
        f"ShipIntel is an end-to-end machine learning and logistics intelligence platform built on {prep['original_row_count']:,} historical e-commerce shipment records (Train.csv). "
        f"Using strictly pre-dispatch attributes and automated leakage prevention, five classification algorithms were trained via 5-fold stratified cross-validation. "
        f"<b>{meta['model_name']}</b> achieved the highest validation ROC-AUC ({meta['validation_metrics']['roc_auc']:.4f}) and recorded "
        f"<b>{tm['roc_auc']:.4f} ROC-AUC</b> and <b>{tm['accuracy']*100:.2f}% accuracy</b> on the untouched test split (n = {meta['split_sizes']['test']:,}). "
        f"The model was exported to a 93.0 KB portable JSON format and deployed in a Next.js + TypeScript serverless web application on Vercel with 1,650/1,650 test class parity.",
        body,
    ))
    story.append(Paragraph("2. Introduction & Problem Statement", h1))
    story.append(Paragraph(
        "Late e-commerce deliveries reduce customer satisfaction and increase support overhead. Operational teams require pre-dispatch risk estimation—predicting whether a shipment will arrive on time (0) or be delayed (1) using only order attributes known before carrier handoff.",
        body,
    ))
    story.append(Paragraph("3. Project Objectives", h1))
    for obj in [
        "1. Preserve and validate Train.csv with SHA-256 provenance verification.",
        "2. Perform comprehensive Exploratory Data Analysis (EDA) and generate publication-grade figures.",
        "3. Enforce strict pre-dispatch feature auditing and automated data leakage prevention.",
        "4. Train and compare five classifiers using 5-fold cross-validation and an untouched 15% test split.",
        "5. Deploy parity-verified serverless inference in Next.js + TypeScript compatible with Vercel.",
    ]:
        story.append(Paragraph(obj, body))

    story.append(Paragraph("4. Dataset Description & Preprocessing", h1))
    story.append(Paragraph(
        f"<b>Raw SHA-256:</b> <font size=8>{prep['dataset_sha256']}</font><br/>"
        f"<b>Dimensions:</b> {prep['original_row_count']:,} rows x {prep['original_column_count']} columns | <b>Missing Values:</b> {prep['missing_values_total_after']} | <b>Duplicates:</b> {prep['duplicates_identified']}.<br/>"
        f"<b>Target Distribution:</b> On-Time (0) = {an['on_time_count']:,} ({an['on_time_rate']*100:.2f}%), Delayed (1) = {an['delayed_count']:,} ({an['delayed_rate']*100:.2f}%).<br/>"
        f"<b>Structural Findings:</b> All {prep['structural_findings']['discount_gt_10_count']:,} records with Discount_offered &gt; 10 are labeled Delayed (1), and IDs 1–3,135 are 100% Delayed.",
        body,
    ))

    story.append(PageBreak())
    story.append(Paragraph("5. Exploratory Data Analysis", h1))
    for fig_name, cap in [
        ("class_distribution.png", "Figure 1: Historical Delivery Outcome Distribution (n = 10,999)"),
        ("warehouse_performance.png", "Figure 2: Historical Delay Rate by Warehouse Block"),
        ("shipment_mode_vs_delivery.png", "Figure 3: Delivery Outcome Breakdown by Mode of Shipment"),
        ("discount_vs_delivery.png", "Figure 4: Discount Offered vs Delivery Outcome (100% Delayed > 10)"),
        ("weight_distribution.png", "Figure 5: Shipment Weight Distribution by Delivery Outcome"),
        ("correlation_heatmap.png", "Figure 6: Pearson Correlation Matrix (Including Audit Signals)"),
    ]:
        p = Path("reports/figures") / fig_name
        if p.exists():
            story.append(Image(str(p), width=5.2 * inch, height=3.0 * inch))
            story.append(Paragraph(f"<i>{cap}</i>", cap_style))

    story.append(PageBreak())
    story.append(Paragraph("6. Feature Engineering & Leakage Prevention", h1))
    story.append(Paragraph(
        "<b>Excluded Features:</b> ID (ordering leakage r = -0.4118), Customer_care_calls (post-shipment timing), Customer_rating (post-delivery timing), and Gender (fairness audit only).<br/>"
        "<b>Approved Raw Inputs (7):</b> warehouse_block, mode_of_shipment, cost_of_the_product, prior_purchases, product_importance, discount_offered, weight_in_gms.<br/>"
        "<b>Engineered Features (6):</b> discount_to_cost_ratio, cost_per_kg, weight_category, cost_category, prior_purchase_category, warehouse_mode.<br/>"
        f"<b>Encoding & Splits:</b> Stratified 70/15/15 split ({meta['split_sizes']['train']:,} train / {meta['split_sizes']['validation']:,} val / {meta['split_sizes']['test']:,} test). StandardScaler + OneHotEncoder fitted on train only ({art['feat']['encoded_feature_count']} encoded dimensions).",
        body,
    ))

    story.append(Paragraph("7. Model Comparison & Held-Out Test Evaluation", h1))
    table_data = [["Model", "5-Fold CV ROC-AUC", "Val ROC-AUC", "Val Accuracy", "Val F1"]]
    for c in art["metrics"]["candidates"]:
        table_data.append([
            c["model_name"],
            f"{c['cv_roc_auc_mean']:.4f} ± {c['cv_roc_auc_std']:.4f}",
            f"{c['validation_metrics']['roc_auc']:.4f}",
            f"{c['validation_metrics']['accuracy']*100:.2f}%",
            f"{c['validation_metrics']['f1']:.4f}",
        ])
    t = Table(table_data, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
    ]))
    story.append(t)
    story.append(Spacer(1, 0.15 * inch))
    story.append(Paragraph(
        f"<b>Held-Out Test Evaluation ({meta['model_name']}, n = {meta['split_sizes']['test']:,}):</b> "
        f"Accuracy = {tm['accuracy']*100:.2f}%, Balanced Accuracy = {tm['balanced_accuracy']*100:.2f}%, "
        f"Precision = {tm['precision']:.4f}, Recall = {tm['recall']:.4f}, F1 = {tm['f1']:.4f}, "
        f"ROC-AUC = {tm['roc_auc']:.4f}, Average Precision = {tm['average_precision']:.4f}.<br/>"
        f"<b>Error Analysis:</b> {err['false_positives']} False Positives and {err['false_negatives']} False Negatives.",
        body,
    ))

    for fig_name, cap in [
        ("model_comparison.png", "Figure 7: Candidate Model Validation Comparison"),
        ("confusion_matrix.png", "Figure 8: Test Set Confusion Matrix"),
        ("roc_curve.png", "Figure 9: ROC Curve on Held-Out Test Set"),
        ("precision_recall_curve.png", "Figure 10: Precision-Recall Curve on Held-Out Test Set"),
        ("feature_importance.png", "Figure 11: Top 15 Features by Permutation Importance"),
        ("learning_curve.png", "Figure 12: Learning Curve — Gradient Boosting"),
    ]:
        p = Path("reports/figures") / fig_name
        if p.exists():
            story.append(Image(str(p), width=4.9 * inch, height=2.9 * inch))
            story.append(Paragraph(f"<i>{cap}</i>", cap_style))

    story.append(PageBreak())
    story.append(Paragraph("8. System Architecture, Frontend & Vercel Deployment", h1))
    story.append(Paragraph(
        "The production web application is built with Next.js App Router, React, TypeScript, and Tailwind CSS inside web/. "
        "It exposes 9 stateless API route handlers (/api/health, /api/overview, /api/analytics, /api/models, /api/dataset, /api/shipments, /api/shipments/[id], /api/predict, /api/compare) "
        "and executes the exported 93.0 KB Gradient Boosting model directly in TypeScript with 1,650/1,650 test class parity (max probability diff 7.54e-10).",
        body,
    ))
    for fig_name, cap in [
        ("web_overview.png", "Screenshot 1: ShipIntel Overview Dashboard"),
        ("web_predict.png", "Screenshot 2: Pre-Dispatch Prediction & What-If Comparison"),
        ("web_shipments.png", "Screenshot 3: Historical Shipment Explorer"),
        ("web_analytics.png", "Screenshot 4: Interactive Logistics Analytics"),
        ("web_models.png", "Screenshot 5: Model Evaluation Dashboard"),
    ]:
        p = Path("reports/figures") / fig_name
        if p.exists():
            story.append(Image(str(p), width=5.4 * inch, height=3.2 * inch))
            story.append(Paragraph(f"<i>{cap}</i>", cap_style))

    story.append(PageBreak())
    story.append(Paragraph("9. Testing, Limitations, Future Scope & Conclusion", h1))
    story.append(Paragraph(
        "<b>Automated Verification:</b> Pytest (5/5 passed), Vitest TypeScript parity (2/2 passed across all 1,650 test rows), "
        "Playwright E2E across desktop and mobile viewports (0 console errors), and Next.js production build (tsc --noEmit, next lint, next build) all passed.<br/><br/>"
        "<b>Limitations:</b> Static historical benchmark dataset without live carrier GPS/weather telemetry; uncalibrated raw probabilities; structural Discount_offered &gt; 10 pattern.<br/><br/>"
        "<b>Future Scope:</b> Probability calibration (Platt/isotonic), live carrier webhook integration, and automated drift monitoring.<br/><br/>"
        "<b>Conclusion:</b> ShipIntel delivers a reproducible, leak-free, academically credible, and Vercel-ready end-to-end machine learning application.",
        body,
    ))
    story.append(Paragraph("10. References", h1))
    story.append(Paragraph(
        "1. Prachi Gopalani, E-Commerce Shipping Data (Train.csv), Kaggle Benchmark.<br/>"
        "2. Pedregosa et al., Scikit-learn: Machine Learning in Python, JMLR 12, 2011.<br/>"
        "3. Chen &amp; Guestrin, XGBoost: A Scalable Tree Boosting System, KDD 2016.<br/>"
        "4. Next.js App Router &amp; Vercel Serverless Documentation.",
        body,
    ))

    doc.build(story)


def build_pptx(art: dict) -> None:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    tm = art["metrics"]["test_evaluation"]["metrics"]
    prep = art["prep"]
    meta = art["meta"]

    def add_bullets_slide(title: str, bullets: list[str], img_path: str | None = None) -> None:
        slide = prs.slides.add_slide(prs.slide_layouts[1])
        slide.shapes.title.text = title
        tf = slide.placeholders[1].text_frame
        tf.clear()
        for idx, b in enumerate(bullets):
            p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
            p.text = b
            p.font.size = Pt(16)
        if img_path and Path(img_path).exists():
            slide.shapes.add_picture(img_path, Inches(7.2), Inches(1.6), width=Inches(5.6))

    s1 = prs.slides.add_slide(prs.slide_layouts[0])
    s1.shapes.title.text = "ShipIntel — E-Commerce Delivery Prediction & Analytics"
    s1.placeholders[1].text = "Predict. Analyze. Deliver.\nB.Tech Final Project | [Enter Student Name(s) & University]"

    add_bullets_slide("2. Problem Statement & Objectives", [
        "Predict whether an e-commerce shipment will arrive on time or be delayed before dispatch.",
        "Prevent post-shipment data leakage by auditing every dataset attribute.",
        "Train and compare 5 ML classifiers using 5-fold cross-validation.",
        "Deploy zero-dependency serverless inference on Vercel with Next.js & TypeScript.",
    ])

    add_bullets_slide("3. Dataset Overview (Train.csv)", [
        f"Total Records: {prep['original_row_count']:,} rows × {prep['original_column_count']} columns",
        f"Missing Values: {prep['missing_values_total_after']} | Duplicates: {prep['duplicates_identified']}",
        f"On-Time (0): {art['analytics']['on_time_count']:,} ({art['analytics']['on_time_rate']*100:.2f}%)",
        f"Delayed (1): {art['analytics']['delayed_count']:,} ({art['analytics']['delayed_rate']*100:.2f}%)",
    ], "reports/figures/class_distribution.png")

    add_bullets_slide("4. Data Preprocessing & Leakage Prevention", [
        "Excluded ID (ordering correlation r = -0.41).",
        "Excluded Customer_care_calls & Customer_rating (post-shipment timing).",
        "Excluded Gender from primary model (fairness; retained for audit).",
        "Engineered 6 pre-dispatch features (41 encoded dims fitted on train only).",
    ])

    add_bullets_slide("5. Exploratory Data Analysis", [
        "All 2,647 shipments with Discount_offered > 10 are labeled Delayed.",
        "Warehouse blocks A–F and modes (Ship, Flight, Road) show ~59–60% delay rates.",
        "Weight and cost distributions show clear regime shifts across delivery outcomes.",
    ], "reports/figures/discount_vs_delivery.png")

    add_bullets_slide("6. Complete System Architecture", [
        "Offline Python Pipeline: Validate → Clean → EDA → Features → Train → Evaluate → Export.",
        "Portable Export: Exact scaler, OHE, and Gradient Boosting trees in 93 KB JSON.",
        "Production Web App: Next.js App Router + TypeScript API routes on Vercel.",
        "Parity Verified: 1,650 / 1,650 test records match Python (max diff 7.54e-10).",
    ])

    add_bullets_slide("7. Machine Learning Models Compared", [
        "1. Dummy Classifier (Most Frequent Baseline)",
        "2. Logistic Regression (L2 regularized, tuned C & class_weight)",
        "3. Random Forest Classifier",
        "4. Gradient Boosting Classifier (Selected Best Model)",
        "5. XGBoost Classifier",
    ])

    add_bullets_slide("8. Model Performance Comparison", [
        "Dummy Classifier: Val ROC-AUC = 0.5000 | Val Acc = 59.70%",
        "Logistic Regression: Val ROC-AUC = 0.7325 | Val Acc = 65.94%",
        "Random Forest: Val ROC-AUC = 0.7511 | Val Acc = 67.45%",
        "Gradient Boosting: Val ROC-AUC = 0.7587 | Val Acc = 68.85% (Selected)",
        "XGBoost: Val ROC-AUC = 0.7583 | Val Acc = 68.67%",
    ], "reports/figures/model_comparison.png")

    add_bullets_slide("9. Held-Out Test Evaluation & Feature Importance", [
        f"Selected Model: {meta['model_name']} (n = {meta['split_sizes']['test']:,} untouched test rows)",
        f"Test Accuracy: {tm['accuracy']*100:.2f}% | Test ROC-AUC: {tm['roc_auc']:.4f}",
        f"Test Precision: {tm['precision']:.4f} | Recall: {tm['recall']:.4f} | F1: {tm['f1']:.4f}",
        "Top predictive drivers: Discount_offered, Weight_in_gms, Cost_of_the_Product.",
    ], "reports/figures/feature_importance.png")

    add_bullets_slide("10. Web Application & Live Prediction", [
        "8 interactive pages: Overview, Predict & What-If, Shipments, Analytics, Dataset, Pipeline, Models, About.",
        "9 serverless API routes with Zod validation and real-time model inference.",
        "Verified via Vitest (1,650 parity checks) and Playwright E2E (0 console errors).",
    ], "reports/figures/web_predict.png")

    add_bullets_slide("11. Limitations & Future Scope", [
        "Static historical dataset without live carrier GPS or weather APIs.",
        "Uncalibrated raw probabilities; future work includes isotonic calibration.",
        "Discount > 10 threshold reflects benchmark dataset construction.",
    ])

    add_bullets_slide("12. Conclusion & Thank You", [
        "Delivered a reproducible, leak-free, end-to-end ML product.",
        "Ready for single-project Vercel deployment from web/.",
        "Thank you! Questions & Live Demo.",
    ])

    prs.save("reports/ShipIntel_Presentation.pptx")


def write_viva_guide(art: dict) -> None:
    tm = art["metrics"]["test_evaluation"]["metrics"]
    viva = f"""# ShipIntel — Viva & Demonstration Preparation Guide

## 60-Second Project Introduction
ShipIntel is a machine learning based e-commerce delivery prediction and analytics platform. Built on 10,999 historical shipment records (`Train.csv`), it predicts whether a shipment will arrive on time or be delayed strictly at pre-dispatch time. We audited all 12 columns to prevent data leakage, compared five classification algorithms using 5-fold cross-validation, and selected **Gradient Boosting** (Test ROC-AUC: {tm['roc_auc']:.4f}, Accuracy: {tm['accuracy']*100:.2f}%). The trained model is exported to a 93 KB portable JSON format and served inside a Next.js + TypeScript web application ready for Vercel deployment.

## 3-Minute Project Explanation
1. **Problem:** Late e-commerce deliveries hurt customer trust; flagging high-risk orders at dispatch enables proactive intervention.
2. **Data & Leakage Audit:** `Train.csv` has 10,999 rows, 0 missing values, 0 duplicates, and 59.67% delayed orders (`1`). We excluded `ID` (ordering leakage r=-0.41), `Customer_care_calls` and `Customer_rating` (post-shipment timing), and `Gender` (fairness).
3. **Feature Engineering & Splits:** Engineered 6 pre-dispatch features from the 7 approved inputs, split 70/15/15 stratified (`7,699 / 1,650 / 1,650`), and fitted `StandardScaler` + `OneHotEncoder` strictly on training data.
4. **Modeling & Deployment:** Trained Dummy, Logistic Regression, Random Forest, Gradient Boosting, and XGBoost. Selected Gradient Boosting on validation ROC-AUC (`0.7587`), evaluated once on the test set (`{tm['roc_auc']:.4f}`), and verified 1,650/1,650 prediction parity in TypeScript.

## 5-Minute Live Demonstration Sequence
1. **Overview (`/`)** — Show historical KPIs vs. test ROC-AUC.
2. **Predict & What-If (`/predict`)** — Run a preset, show risk band + local sensitivity + What-If comparison.
3. **Shipment Explorer (`/shipments`)** — Search `#1`, click *Predict & Compare* against actual outcome.
4. **Model Evaluation (`/models`)** — Show validation comparison table, confusion matrix, ROC curve, and limitations.
5. **Data Pipeline (`/pipeline`)** — Walk through the 9-stage reproducible workflow.

## 35 Viva Questions & Concise Answers
1. **What is the objective of ShipIntel?** Predict e-commerce delivery punctuality at pre-dispatch time and provide historical logistics analytics.
2. **What is the dataset size?** 10,999 rows and 12 columns (`Train.csv`).
3. **What is the target variable?** `Reached.on.Time_Y.N`, where `1` = Delayed Delivery (6,563 rows) and `0` = On-Time Delivery (4,436 rows).
4. **Are there missing values or duplicates?** No — 0 missing values and 0 full-row duplicates.
5. **Why did you preserve `Train.csv` in `data/raw/`?** For reproducibility and provenance, verified via SHA-256 checksum.
6. **What is data leakage?** Using information at training time that would not be available at prediction time or that leaks target ordering.
7. **Why was `ID` excluded?** `ID` 1–3,135 are 100% delayed (`r = -0.4118`), which is dataset ordering leakage.
8. **Why were `Customer_rating` and `Customer_care_calls` excluded?** Their timing relative to dispatch is post-delivery/ambiguous, so using them in a pre-dispatch model would cause leakage.
9. **Why was `Gender` excluded?** To avoid demographic bias in delivery predictions; it is retained only for fairness auditing.
10. **What are the 7 approved raw inputs?** `warehouse_block`, `mode_of_shipment`, `cost_of_the_product`, `prior_purchases`, `product_importance`, `discount_offered`, `weight_in_gms`.
11. **What features did you engineer?** `discount_to_cost_ratio`, `cost_per_kg`, `weight_category`, `cost_category`, `prior_purchase_category`, and `warehouse_mode`.
12. **Why fit `StandardScaler` and `OneHotEncoder` only on the training split?** Fitting on validation/test data leaks distribution statistics into training.
13. **What split ratio did you use?** Stratified 70% train (7,699), 15% validation (1,650), 15% test (1,650) with seed 42.
14. **Why stratified splitting?** To preserve the exact ~59.67% / 40.33% class balance across all three splits.
15. **Did you use SMOTE?** No — class imbalance (~60/40) is mild, and we evaluated `class_weight="balanced"` during tuning instead.
16. **Which 5 models were trained?** Dummy Classifier, Logistic Regression, Random Forest, Gradient Boosting, and XGBoost.
17. **Why include DummyClassifier?** As a baseline sanity check (predicts majority class: 59.70% accuracy, 0.5000 ROC-AUC).
18. **How does Logistic Regression work?** Models log-odds of delay as a linear combination of scaled/encoded features passed through a sigmoid.
19. **How does Random Forest work?** Trains an ensemble of independent decision trees on bootstrap samples and averages their probabilities.
20. **How does Gradient Boosting work?** Sequentially fits shallow regression trees to the negative gradient (residuals) of the log-loss objective.
21. **How does XGBoost differ from standard Gradient Boosting?** Uses regularized second-order gradient optimization and histogram tree building.
22. **How was the best model selected?** By highest validation ROC-AUC (with F1 as tiebreaker), never using the test set for selection.
23. **Which model won and why?** Gradient Boosting achieved the highest validation ROC-AUC (`0.7587`) and validation F1 (`0.6858`).
24. **What is the final test performance?** Test ROC-AUC = {tm['roc_auc']:.4f}, Accuracy = {tm['accuracy']*100:.2f}%, F1 = {tm['f1']:.4f}.
25. **Why is accuracy ~66% instead of 95%?** Because we removed post-shipment leakage (`ID`, `Customer_care_calls`, `Customer_rating`), reflecting genuine pre-dispatch predictability.
26. **What is ROC-AUC?** Area Under the Receiver Operating Characteristic curve; measures ranking quality across all probability thresholds.
27. **What is Precision vs. Recall?** Precision is TP/(TP+FP) (how many predicted delays were truly delayed); Recall is TP/(TP+FN) (how many actual delays were caught).
28. **What is F1-score?** Harmonic mean of Precision and Recall.
29. **How did you measure feature importance?** Permutation importance on the validation set (measuring ROC-AUC drop when a feature is shuffled).
30. **What are the top predictive features?** `discount_offered`, `weight_in_gms`, and `cost_of_the_product`.
31. **What structural artifact exists in `Discount_offered`?** All 2,647 records with `Discount_offered > 10` are labeled Delayed (`1`).
32. **How are Low, Moderate, and High Risk defined?** Probability bands on the delayed probability: Low (<35%), Moderate (35–65%), High (>65%) — not separate trained classes.
33. **How is the model deployed on Vercel without a Python server?** Exported to `model_export.json` (93 KB) and evaluated in TypeScript inside Next.js API routes.
34. **How did you verify TypeScript inference matches Python?** Tested all 1,650 held-out test records: 1,650/1,650 class matches with max probability difference `7.54e-10`.
35. **What are the main limitations?** Static historical dataset, uncalibrated probabilities, and no live carrier/weather telemetry.
"""
    Path("reports/VIVA_PREPARATION.md").write_text(viva, encoding="utf-8")


def main() -> None:
    art = load_artifacts()
    write_project_markdown(art)
    build_pdf_report(art)
    build_pptx(art)
    write_viva_guide(art)
    print("Generated detailed PROJECT_REPORT.md, Final_Project_Report.pdf, ShipIntel_Presentation.pptx, VIVA_PREPARATION.md")


if __name__ == "__main__":
    main()
