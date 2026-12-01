# ShipIntel — Product Redesign & Production Upgrade Summary

## 1. Summary of Frontend Improvements
- **Commercial SaaS Identity:** Removed all academic/student/college project references from public-facing web pages while preserving all academic reports, notebooks, and presentations in `reports/` and `notebooks/`.
- **Refined Visual System:** Adopted a clean Linear/Stripe/Vercel-inspired neutral slate surface (`#F8FAFC`), deep navy sidebar (`#0B1120`), Inter typography, subtle borders, and semantic status colors (emerald on-time, amber moderate risk, red elevated delay risk).
- **Grouped Sidebar Navigation:** Organized into **Workspace** (`Overview`, `Predict Delivery`, `Shipment Explorer`, `Analytics`), **Intelligence** (`Dataset Explorer`, `Data Pipeline`, `Model Performance`), and **Resources** (`About ShipIntel`, `Documentation`).
- **Flagship Predict Delivery & Scenario Comparison:** Two-column layout with INR product value input, stacked probability bar, model-based sensitivity insights, changed-attribute badges, and explicit disclosure that scores are uncalibrated historical estimates.
- **SEO, Accessibility & Error Boundaries:** Added `web/app/icon.svg`, Open Graph metadata, `ShipIntel — Delivery Risk & Logistics Intelligence` title, `not-found.tsx` (404), and `error.tsx`.

## 2. Updated Page Structure (`web/app/`)
| Route | Page | Purpose |
| :--- | :--- | :--- |
| `/` | Overview | Historical logistics KPIs, outcome breakdown, warehouse & mode performance, risk patterns |
| `/predict` | Predict Delivery | Two-column pre-dispatch risk assessment, probability bar, Scenario Comparison, local history |
| `/shipments` | Shipment Explorer | Searchable/filterable historical records in INR, detail modal, CSV export |
| `/analytics` | Analytics | Delay rates by discount, weight, INR value band, importance, and distribution plots |
| `/dataset` | Dataset Explorer | Raw (`Train.csv`), Cleaned, and Feature-Engineered views, SHA-256, CSV download |
| `/pipeline` | Data Pipeline | 7-stage offline-training-to-serverless-inference architecture |
| `/models` | Model Performance | 5-model comparison, held-out test metrics, confusion matrix, ROC/PR curves, ablation & drift audit |
| `/about` | About ShipIntel | Product overview, capabilities, transparency, GitHub & Kaggle dataset links |
| `/docs` | Documentation | Currency localization methodology & serverless API reference |

## 3. Currency Localization Methodology (`web/lib/currency.ts`)
- **Formatting:** `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })` (e.g., `₹17,640`, `₹1,25,000`).
- **ML Integrity Preservation:** The Kaggle dataset (`prachi13/customer-analytics`) stores `Cost_of_the_Product` in abstract/USD-scale units (`96–310`). To localize to INR without altering trained feature relationships, cost thresholds, or Python-to-TypeScript parity, ShipIntel uses a static reference rate (**1 model unit = ₹84 INR**), converting INR inputs back to model units prior to inference.

## 4. Backend & Model Integrity Verification
- `web/lib/validation.ts` accepts both `cost_inr` and `cost_of_the_product`, transforming `cost_inr` via `inrToModelUnits()` before calling `runPrediction()`.
- **Vitest Parity:** `2/2` passed, including **1,650 / 1,650** exact class match against `reports/test_predictions.csv` and identical probability output between `cost_of_the_product: 210` and `cost_inr: 17640`.

## 5. Testing Results
- `pytest -v`: **5/5 passed**
- `tsc --noEmit` & `next lint`: **0 errors**
- `vitest run`: **2/2 passed**
- `next build`: **21/21 pages built**
- `playwright test`: **2/2 passed** (9 API endpoints + 9 UI pages + INR checks + zero academic wording + mobile drawer + 0 console errors)

## 6. Before & After Screenshots
- **Before (Academic UI):** `reports/figures/web_overview.png`, `web_predict.png`, `web_shipments.png`, `web_analytics.png`, `web_models.png`
- **After (Product Upgrade):** `reports/figures/upgrade_overview.png`, `upgrade_predict.png`, `upgrade_shipments.png`, `upgrade_analytics.png`, `upgrade_models.png`

## 7. Deployment Status & Remaining Limitations
- **GitHub:** `https://github.com/abhinavsaha24/ShipIntel.git` (`main`)
- **Vercel:** `https://ship-intel-sable.vercel.app` (Root Directory: `web`)
- **Limitations:** Static historical benchmark dataset (no live carrier/weather telemetry), static INR reference rate (`₹84`), and uncalibrated raw classifier probabilities (Brier Score `0.1815`).
