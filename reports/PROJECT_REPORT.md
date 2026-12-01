# ShipIntel — Machine Learning Based E-Commerce Delivery Prediction and Analytics

**Tagline:** Predict. Analyze. Deliver.  
**Student Name(s):** [Enter Student Name(s)]  
**Roll Number / Batch:** [Enter Roll Number & Batch]  
**Department & University:** [Enter Department & University]  
**Faculty Guide:** [Enter Faculty Guide Name]  

---

## Abstract
ShipIntel is an end-to-end machine learning and logistics intelligence system built on **10,999** historical e-commerce shipment records (`Train.csv`). The objective is to predict whether an order will arrive **On-Time** (`0`) or be **Delayed** (`1`) strictly at pre-dispatch time. Every dataset attribute was audited for temporal availability and leakage risk: `ID` (ordering correlation `r = -0.4118`), `Customer_care_calls` (post-shipment ambiguity), `Customer_rating` (post-delivery), and `Gender` (demographic fairness) were excluded from predictive training. Six domain-motivated pre-dispatch features were engineered from the seven approved inputs and encoded into 41 dimensions fitted exclusively on the training split (`7,699` rows).

Five classifiers (Dummy Classifier, Logistic Regression, Random Forest, Gradient Boosting, and XGBoost) were trained with 5-fold stratified cross-validation and compared on a held-out validation split (`1,650` rows). **Gradient Boosting** achieved the highest validation ROC-AUC (**0.7587**) and validation F1 (**0.6858**). Evaluated once on the untouched test set (`1,650` rows), it achieved **ROC-AUC = 0.7361**, **Accuracy = 66.42%**, **Precision = 0.8308**, **Recall = 0.5488**, and **F1 = 0.6610**. For Vercel serverless deployment without a separate Python server, the exact fitted preprocessor and Gradient Boosting decision trees were exported to a **93.0 KB** portable JSON artifact (`model_export.json`) and verified for **1,650 / 1,650** exact class parity (`max probability diff = 7.54e-10`) in TypeScript.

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
- **SHA-256 Checksum:** `dcdc3fd8f0507ec400174ef70d88d634321cc2ce8f4ea11bf4e8c847fdd325b3`
- **Dimensions:** 10,999 rows × 12 columns
- **Target Variable (`Reached.on.Time_Y.N`):**
  - `0` → **On-Time Delivery**: 4,436 records (40.33%)
  - `1` → **Delayed Delivery**: 6,563 records (59.67%)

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
| Block A | 1,833 | 758 | 1,075 | 58.65% |
| Block B | 1,833 | 729 | 1,104 | 60.23% |
| Block C | 1,833 | 739 | 1,094 | 59.68% |
| Block D | 1,834 | 738 | 1,096 | 59.76% |
| Block F | 3,666 | 1,472 | 2,194 | 59.85% |

### Shipment Mode Historical Performance
| Mode | Total Shipments | On-Time | Delayed | Delay Rate |
| :--- | :--- | :--- | :--- | :--- |
| Flight | 1,777 | 708 | 1,069 | 60.16% |
| Road | 1,760 | 725 | 1,035 | 58.81% |
| Ship | 7,462 | 3,003 | 4,459 | 59.76% |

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
- **Splitting & Encoding:** Stratified 70/15/15 split (`7,699` train / `1,650` val / `1,650` test, `random_state=42`, 0 ID overlap). `StandardScaler` and `OneHotEncoder` were fitted **exclusively on `train.csv`**, producing 41 encoded features.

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
| Dummy Classifier | 0.5000 ± 0.0000 | 0.5000 | 59.70% | 0.5970 | 1.0000 | 0.7476 | 0.00s |
| Logistic Regression | 0.7342 ± 0.0037 | 0.7325 | 65.94% | 0.8579 | 0.5147 | 0.6434 | 5.77s |
| Random Forest | 0.7434 ± 0.0041 | 0.7511 | 67.45% | 0.9226 | 0.4964 | 0.6455 | 5.71s |
| Gradient Boosting | 0.7471 ± 0.0046 | 0.7587 | 68.85% | 0.8618 | 0.5695 | 0.6858 | 11.10s |
| XGBoost | 0.7474 ± 0.0048 | 0.7583 | 68.67% | 0.8589 | 0.5685 | 0.6842 | 3.43s |

### Selected Model Held-Out Test Evaluation (`Gradient Boosting`, `n = 1,650`)
- **Accuracy:** 66.42% | **Balanced Accuracy:** 69.18%
- **Precision:** 0.8308 | **Recall:** 0.5488 | **F1-Score:** 0.6610 | **Macro F1:** 0.6642
- **ROC-AUC:** 0.7361 | **Average Precision:** 0.8468
- **Confusion Matrix:** TN=556, FP=110, FN=444, TP=540
- **Error Analysis:** 110 False Positives (mean discount 5.11, mean weight 1938.73g) and 444 False Negatives (mean discount 5.62, mean weight 4535.72g).

### Global Permutation Feature Importance (Validation ROC-AUC Drop)
| Raw Input Group | Aggregated Permutation Importance | Aggregated Model Importance |
| :--- | :--- | :--- |
| `discount_offered` | 0.092829 | 0.851179 |
| `weight_in_gms` | 0.066888 | 0.131759 |
| `prior_purchases` | 0.005041 | 0.011179 |
| `cost_of_the_product` | 0.002491 | 0.005485 |
| `product_importance` | 0.001631 | 0.000397 |
| `warehouse_block` | 0.000000 | 0.000000 |
| `mode_of_shipment` | 0.000000 | 0.000000 |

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
