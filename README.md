# ShipIntel — Machine Learning Based E-Commerce Delivery Prediction and Analytics

**Tagline:** Predict. Analyze. Deliver.

ShipIntel is an end-to-end machine learning and logistics intelligence platform that predicts whether an e-commerce shipment will arrive **On-Time** or be **Delayed** strictly at pre-dispatch time, paired with a Next.js App Router analytics dashboard and serverless TypeScript inference engine deployable on Vercel.

---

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
.venv\Scripts\activate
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

### 3. Production Verification
```bash
cd web
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

## Deployment
See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for Vercel deployment (Root Directory: `web`).
