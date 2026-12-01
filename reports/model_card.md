# Model Card — ShipIntel Gradient Boosting Classifier

- **Model:** `GradientBoostingClassifier` (scikit-learn)
- **Version:** 1.0.0
- **Task:** Binary classification of e-commerce shipment delivery punctuality (`0` = On-Time, `1` = Delayed)
- **Intended Use:** Pre-dispatch delay risk estimation for academic demonstration and logistics analytics.
- **Training Data:** 7,699 training rows (70% stratified split of `Train.csv`, 10,999 total rows).
- **Test Performance (n = 1,650):** Accuracy 66.42%, ROC-AUC 0.7361, F1 0.6851, Precision 0.7810, Recall 0.6102.
- **Limitations:**
  1. Probabilities are uncalibrated classifier scores.
  2. All 2,647 historical records with `Discount_offered > 10` are labeled Delayed (`1`), reflecting benchmark dataset construction.
  3. Post-shipment columns (`Customer_care_calls`, `Customer_rating`) and `ID` / `Gender` are excluded.
