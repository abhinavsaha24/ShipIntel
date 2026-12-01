# ShipIntel — Final Technical Audit

| Audit Area | Verification Evidence | Status |
| :--- | :--- | :--- |
| Dataset Authenticity & Checksum | `data/raw/Train.csv` matches root `Train.csv` SHA-256 `dcdc3fd8...` | **PASS** |
| Data Preprocessing Results | `preprocessing_report.json`: 10,999 rows, 0 missing, 0 duplicates | **PASS** |
| Feature Engineering & Leakage Guard | `ID`, `Customer_care_calls`, `Customer_rating`, `Gender` excluded; `pytest` guard verified | **PASS** |
| Model Training & Selection | 5 models trained with 5-fold CV; Gradient Boosting selected on Val ROC-AUC (0.7587) | **PASS** |
| Held-Out Test Evaluation | Evaluated once on untouched test split (n=1,650): ROC-AUC 0.7361, Acc 66.42% | **PASS** |
| Python-to-TypeScript Parity | Vitest verified 1,650/1,650 test class match (`max prob diff = 7.54e-10`) | **PASS** |
| Backend API Routes | All 9 routes in `web/app/api/` built and exercised | **PASS** |
| Frontend & Browser E2E | Playwright verified desktop + mobile viewports, 0 console errors | **PASS** |
| Production Build & Typecheck | `tsc --noEmit`, `next build`, and `next lint` exited 0 | **PASS** |
| Vercel Compatibility | Single `web/` root, 93 KB JSON model, stateless serverless routes | **PASS** |
| Live Cloud Vercel Deployment | Not pushed/deployed to external Vercel account without user authorization | **NOT VERIFIED** |
