# ShipIntel

ShipIntel is a team project that estimates shipment-delay risk before dispatch. A Python training pipeline exports a model that runs directly in the Next.js API in TypeScript.

## Start here

- **Contribution:** Abhinav's [INR localization change](https://github.com/abhinavsaha24/ShipIntel/commit/1171b629ee6a6b778333cc09184bcdd889c0ee8c) updates the prediction form and currency formatting.
- **One check to read:** The [Playwright regression test](web/tests/e2e/app.spec.ts) checks that ₹17,640 and 210 internal demo units produce the same probability through the prediction endpoint. The conversion is a fixed convention for the demo, not a live exchange rate or a claim about the dataset's original currency.
- **Try the UI:** In `web/`, run `npm ci` and `npm run dev`, then open `http://localhost:3000/predict`. The browser setup and Python retraining steps are below.

## What the evaluation shows

The [model card](reports/model_card.md) reports **0.7361 ROC-AUC** on a stratified holdout (1,650 examples). An [ID-ordered stress test](reports/ablation_and_robustness.json) reports **0.4931 ROC-AUC** on the held-out tail (1,999 examples). The first 3,135 IDs are all labeled delayed; ID order is not a verified time axis. The results show that performance is sensitive to the evaluation split. This is an academic demo, not evidence of production performance or calibrated risk.

## System Architecture

```mermaid
flowchart LR
    A[data/raw/Train.csv] --> B[Validation & Cleaning]
    B --> C[EDA & Analytics JSON]
    B --> D[Pre-Dispatch Feature Engineering]
    D --> E[Stratified 70/15/15 Split]
    E --> F[5-Fold CV Model Training]
    F --> G[Held-Out Test Evaluation]
    G --> H[Portable JSON Export 93 KB]
    H --> I[Next.js + TS Serverless API on Vercel]
```

## Dataset & Leakage Prevention

- **Source:** `Train.csv` (10,999 records × 12 columns, 0 missing values, 0 duplicates)
- **Target (`Reached.on.Time_Y.N`):** `0` = On-Time Delivery (4,436 / 40.33%), `1` = Delayed Delivery (6,563 / 59.67%)
- **Approved Pre-Dispatch Inputs (7):** `warehouse_block`, `mode_of_shipment`, `cost_of_the_product`, `prior_purchases`, `product_importance`, `discount_offered`, `weight_in_gms`
- **Excluded Features:** `ID` (ordering leakage `r = -0.4118`), `Customer_care_calls` & `Customer_rating` (post-shipment timing), `Gender` (fairness; retained for audit).

## Model Performance

| Model | 5-Fold CV ROC-AUC | Val ROC-AUC | Val Accuracy | Val F1 |
| :--- | :--- | :--- | :--- | :--- |
| Dummy Classifier | 0.5000 ± 0.0000 | 0.5000 | 59.70% | 0.7476 |
| Logistic Regression | 0.7342 ± 0.0037 | 0.7325 | 65.94% | 0.6434 |
| Random Forest | 0.7434 ± 0.0041 | 0.7511 | 67.45% | 0.6455 |
| **Gradient Boosting (Selected)** | **0.7471 ± 0.0046** | **0.7587** | **68.85%** | **0.6858** |
| XGBoost | 0.7474 ± 0.0048 | 0.7583 | 68.67% | 0.6842 |

- **Held-Out Test Set (`n = 1,650`, Gradient Boosting):** Accuracy = **66.42%**, Precision = **0.7810**, Recall = **0.6102**, F1 = **0.6851**, ROC-AUC = **0.7361**
- **TypeScript Parity:** **1,650 / 1,650** exact class match (`max probability diff = 7.54e-10`).

## Local Setup & Execution

### 1. Python ML Pipeline
```bash
python -m venv .venv
source .venv/bin/activate  # Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run_pipeline.py
pytest -v
```

### 2. Next.js Web Application
```bash
cd web
npm ci
npm run dev
```

### 3. Verify from a clean checkout

Use Node.js 22 and run these commands from the repository root. The web checks use checked-in model artifacts; retraining is not required.

```bash
cd web
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts the production server, so the build must run before browser tests. On a fresh Ubuntu runner, install Chromium system dependencies with `npx playwright install --with-deps chromium`. If you have a dev server on port 3000, stop it first. Test screenshots and any failure traces go to `web/test-results/` instead of overwriting checked-in report images.

`POST /api/predict` returns HTTP 400 for malformed JSON or inputs that fail validation, and HTTP 500 if a valid request cannot be evaluated. The API does not expose internal exception details.

## Deployment
See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for Vercel deployment (Root Directory: `web`).
