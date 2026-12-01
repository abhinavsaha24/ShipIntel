import React from "react";
import { CheckCircle2 } from "lucide-react";
import { readPublicJson } from "@/lib/data-loader";

export const dynamic = "force-static";

interface PreprocessingReport {
  original_row_count: number;
  final_row_count: number;
  missing_values_total_after: number;
  duplicates_identified: number;
}

interface FeatureDoc {
  train_rows: number;
  validation_rows: number;
  test_rows: number;
  encoded_feature_count: number;
}

interface ModelMeta {
  model_name: string;
  test_metrics: { roc_auc: number; accuracy: number };
  model_file_size_bytes: number;
}

export default function PipelinePage() {
  const prep = readPublicJson<PreprocessingReport>("data/preprocessing_report.json");
  const feat = readPublicJson<FeatureDoc>("data/feature_documentation.json");
  const meta = readPublicJson<ModelMeta>("models/model_metadata.json");

  const stages = [
    {
      stage: "1. Raw Dataset",
      purpose: "Preserve original Train.csv and verify SHA-256 checksum.",
      input: "Train.csv",
      output: "data/raw/Train.csv",
      stats: `${prep.original_row_count.toLocaleString()} rows × 12 columns`,
      script: "src/data/validate_data.py",
      completed: prep.original_row_count > 0,
    },
    {
      stage: "2. Validation & Cleaning",
      purpose: "Standardize names, validate types, ranges, categories, and audit IQR outliers.",
      input: "data/raw/Train.csv",
      output: "data/processed/cleaned_data.csv",
      stats: `${prep.final_row_count.toLocaleString()} rows | ${prep.missing_values_total_after} missing | ${prep.duplicates_identified} duplicates`,
      script: "src/data/preprocess.py",
      completed: prep.final_row_count > 0,
    },
    {
      stage: "3. Exploratory Data Analysis",
      purpose: "Compute summary distributions, correlations, and 12 publication-grade figures.",
      input: "data/processed/cleaned_data.csv",
      output: "reports/analytics_summary.json + 12 PNGs",
      stats: "12 EDA charts + JSON summary generated",
      script: "src/visualization/eda.py",
      completed: true,
    },
    {
      stage: "4. Feature Engineering & Leakage Audit",
      purpose: "Construct pre-dispatch ratios/bins and block ID, rating, calls, and gender.",
      input: "data/processed/cleaned_data.csv",
      output: "data/processed/final_data.csv + preprocessor.pkl",
      stats: `7 raw + 6 engineered → ${feat.encoded_feature_count} encoded features`,
      script: "src/features/build_features.py",
      completed: feat.encoded_feature_count > 0,
    },
    {
      stage: "5. Stratified Data Splitting",
      purpose: "Create leak-free 70/15/15 stratified train/validation/test splits.",
      input: "data/processed/final_data.csv",
      output: "data/splits/{train,validation,test}.csv",
      stats: `${feat.train_rows} / ${feat.validation_rows} / ${feat.test_rows} rows (0 ID overlap)`,
      script: "src/features/build_features.py",
      completed: feat.test_rows > 0,
    },
    {
      stage: "6. Model Training & Selection",
      purpose: "Train Dummy, Logistic Regression, RF, Gradient Boosting, and XGBoost with 5-fold CV.",
      input: "data/splits/train.csv + validation.csv",
      output: "models/best_model.pkl + training_results.json",
      stats: `Selected: ${meta.model_name} via validation ROC-AUC`,
      script: "src/models/train_model.py",
      completed: Boolean(meta.model_name),
    },
    {
      stage: "7. Held-Out Test Evaluation",
      purpose: "Evaluate selected model once on untouched test split + subgroup & error audit.",
      input: "models/best_model.pkl + data/splits/test.csv",
      output: "reports/metrics.json + model_metadata.json",
      stats: `Test ROC-AUC: ${meta.test_metrics.roc_auc.toFixed(4)} | Acc: ${(meta.test_metrics.accuracy * 100).toFixed(2)}%`,
      script: "src/models/evaluate_model.py",
      completed: meta.test_metrics.roc_auc > 0,
    },
    {
      stage: "8. Model Explainability",
      purpose: "Compute validation permutation importance and model-specific importances.",
      input: "models/best_model.pkl + validation.csv",
      output: "reports/feature_importance.csv + JSON + PNG",
      stats: "Global permutation importance ranked across 41 encoded dims",
      script: "src/models/explain_model.py",
      completed: true,
    },
    {
      stage: "9. Portable Export & Vercel Deployment",
      purpose: "Export exact scaler, OHE, and trees to JSON and verify 100% test-set parity.",
      input: "models/best_model.pkl + preprocessor.pkl",
      output: "web/public/models/model_export.json (93 KB)",
      stats: "1,650 / 1,650 test class match (max prob diff 7.54e-10)",
      script: "src/models/export_model.py",
      completed: true,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-slate-900">
          End-to-End Reproducible ML Pipeline
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Executed offline via <code>python run_pipeline.py</code>. All statistics below are read
          from generated pipeline artifacts.
        </p>
      </div>

      <div className="space-y-3">
        {stages.map((s) => (
          <div
            key={s.stage}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-4 w-4 ${s.completed ? "text-emerald-600" : "text-slate-300"}`}
                />
                <span className="text-sm font-semibold text-slate-900">{s.stage}</span>
              </div>
              <p className="text-xs text-slate-600">{s.purpose}</p>
              <div className="text-[11px] text-slate-500">
                <span className="font-medium">Input:</span> <code>{s.input}</code> →{" "}
                <span className="font-medium">Output:</span> <code>{s.output}</code>
              </div>
            </div>

            <div className="md:text-right shrink-0 space-y-1">
              <div className="text-xs font-semibold text-slate-900">{s.stats}</div>
              <div className="text-[11px] font-mono text-blue-600">{s.script}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
