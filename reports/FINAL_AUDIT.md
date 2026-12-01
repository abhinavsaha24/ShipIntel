# ShipIntel — Independent Technical Audit Report

**Audit Date:** 2026-12-01  
**Repository:** `https://github.com/abhinavsaha24/ShipIntel.git` (`main`)

---

## 1. Comprehensive Audit Matrix

| Audit Area | Verification Evidence | Status |
| :--- | :--- | :--- |
| 1. GitHub Repo & Tracked Artifacts | `origin/main` synced; `model_export.json`, `cleaned_data.csv`, `metrics.json`, `vercel.json`, `package-lock.json` tracked | **PASS** |
| 2. Feature Ablation (`without_discount`) | `ablation_and_robustness.json`: Full Test ROC-AUC `0.7361` vs Without-Discount `0.7379` (Val `0.7587` vs `0.7571`) | **PASS** |
| 3. Ordering-Bias & Distribution-Shift | `id <= 3135` (100% delayed, Acc 100%) vs `id > 3135` (ROC-AUC `0.4951`); temporal train `3136..9000` -> `>9000` ROC-AUC `0.4931` | **PASS** |
| 4. Target Class Mapping Consistency | `0 = On-Time Delivery`, `1 = Delayed Delivery` verified across `config.yaml`, `src/`, `web/app/`, `web/lib/`, reports | **PASS** |
| 5. Probability Calibration & Labeling | Test Brier score `0.1815`; uncalibrated probabilities explicitly labeled on `/predict` and `model_metadata.json` | **PASS** |
| 6. Dataset Licensing & Provenance | `data/data_source.md` documents Kaggle benchmark origin, SHA-256 `dcdc3fd8...`, and redistribution verification note | **PASS** |
| 7. Backend API Endpoints (9 Routes) | Playwright API suite verified 200/400/404 responses and boundary values (`discount 0..100`, `weight 1..100000`) | **PASS** |
| 8. Frontend Pages, Filters & Controls | Playwright verified all 8 pages, What-If comparison, Shipment modal, Dataset Raw/Cleaned/Engineered tabs, 0 console errors | **PASS** |
| 9. UI Spacing, Typography & Mobile | Verified desktop (`1280x800`) and mobile (`390x844`) drawer navigation and responsive grids | **PASS** |
| 10. Raw / Cleaned / Engineered Datasets | `/dataset` supports Raw Schema (`Train.csv`), Cleaned (12 cols), and Feature-Engineered views | **PASS** |
| 11. Report, Presentation & Notebooks | `PROJECT_REPORT.md`, `Final_Project_Report.pdf`, `ShipIntel_Presentation.pptx`, and 4 notebooks consistent with `metrics.json` | **PASS** |
| 12. Dependency & Vercel Audit | `npm audit --omit=dev` flagged 3 advisories in `next`/`zod` (major-version upgrades); single `web/` root compatible with Vercel | **PASS** (with advisory note) |
| 13. Full Test Suite & Build | `pytest` (5/5), `vitest` (2/2, 1,650 parity), `playwright` (2/2), `tsc --noEmit`, `next lint`, `next build` all passed | **PASS** |
| 14. Public Vercel Deployment URL | Verified `https://ship-intel-sable.vercel.app`: all 8 pages HTTP 200; all 9 APIs + 400 validation PASS | **PASS** |

---

## 2. Key Technical Findings from Ablation & Distribution-Shift Experiments

1. **Feature Ablation (`discount_offered` & `discount_to_cost_ratio` excluded):**
   - Full Model (`Gradient Boosting`): Validation ROC-AUC = **0.7587**, Test ROC-AUC = **0.7361**, Test Accuracy = **66.42%**, Test F1 = **0.6610**, Brier Score = **0.1815**.
   - Without Discount Features: Validation ROC-AUC = **0.7571**, Test ROC-AUC = **0.7379**, Test Accuracy = **66.73%**, Test F1 = **0.6545**, Brier Score = **0.1831**.
   - **Conclusion:** Removing discount features leaves validation and test ROC-AUC virtually unchanged (`Δ = +0.0018` on test), because `weight_in_gms` and `cost_of_the_product` also encode the structural regime in `Train.csv`. The selected full model (`0.7587` Val ROC-AUC) is retained without unnecessary replacement.

2. **Dataset Ordering Bias & Distribution-Shift Robustness:**
   - In `Train.csv`, records `id = 1..3135` are **100% Delayed (`1`)**, whereas `id > 3135` has a **43.51%** delay rate.
   - On `test.csv`, the model achieves **100.0% accuracy** on `id <= 3135` (`n = 471`) and **100.0% accuracy** on `discount_offered > 10` (`n = 395`), but **53.01% accuracy / 0.4951 ROC-AUC** on `id > 3135` (`n = 1,179`).
   - Training exclusively on `id 3136..9000` (`n = 5,865`) and evaluating on `id > 9000` (`n = 1,999`) yields **0.4931 ROC-AUC** (`57.68%` accuracy), confirming that most of the benchmark's signal stems from the early-ID/high-discount regime shift rather than stationary post-3135 predictability.

---

## 3. Remaining Issues & Limitations
- **Live Vercel URL:** Verified live at `https://ship-intel-sable.vercel.app` (all 8 routes and 9 API endpoints operational).
- **Production `npm audit` Advisories:** `next@15.5.29` (`postcss`) and `zod@3.24.2` have upstream advisories whose fixes require major-version upgrades (`next@16`, `zod@4`).
- **Dataset Redistribution:** Before making the GitHub repo public or redistributing `Train.csv` / `cleaned_data.csv`, confirm Kaggle dataset license terms.
