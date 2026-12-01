# ShipIntel — Viva & Demonstration Preparation Guide

## 60-Second Project Introduction
ShipIntel is a machine learning based e-commerce delivery prediction and analytics platform. Built on 10,999 historical shipment records (`Train.csv`), it predicts whether a shipment will arrive on time or be delayed strictly at pre-dispatch time. We audited all 12 columns to prevent data leakage, compared five classification algorithms using 5-fold cross-validation, and selected **Gradient Boosting** (Test ROC-AUC: 0.7361, Accuracy: 66.42%). The trained model is exported to a 93 KB portable JSON format and served inside a Next.js + TypeScript web application ready for Vercel deployment.

## 3-Minute Project Explanation
1. **Problem:** Late e-commerce deliveries hurt customer trust; flagging high-risk orders at dispatch enables proactive intervention.
2. **Data & Leakage Audit:** `Train.csv` has 10,999 rows, 0 missing values, 0 duplicates, and 59.67% delayed orders (`1`). We excluded `ID` (ordering leakage r=-0.41), `Customer_care_calls` and `Customer_rating` (post-shipment timing), and `Gender` (fairness).
3. **Feature Engineering & Splits:** Engineered 6 pre-dispatch features from the 7 approved inputs, split 70/15/15 stratified (`7,699 / 1,650 / 1,650`), and fitted `StandardScaler` + `OneHotEncoder` strictly on training data.
4. **Modeling & Deployment:** Trained Dummy, Logistic Regression, Random Forest, Gradient Boosting, and XGBoost. Selected Gradient Boosting on validation ROC-AUC (`0.7587`), evaluated once on the test set (`0.7361`), and verified 1,650/1,650 prediction parity in TypeScript.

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
24. **What is the final test performance?** Test ROC-AUC = 0.7361, Accuracy = 66.42%, F1 = 0.6610.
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
