import React from "react";
import { CheckCircle2 } from "lucide-react";
import { readPublicJson } from "@/lib/data-loader";
import { formatIndianNumber } from "@/lib/currency";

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
}

export default function PipelinePage() {
  const prep = readPublicJson<PreprocessingReport>("data/preprocessing_report.json");
  const feat = readPublicJson<FeatureDoc>("data/feature_documentation.json");
  const meta = readPublicJson<ModelMeta>("models/model_metadata.json");

  const stages = [
    {
      stage: "1. Data Ingestion",
      purpose: "Ingest benchmark Train.csv and verify cryptographic SHA-256 provenance.",
      artifact: "data/raw/Train.csv",
      stats: `${formatIndianNumber(prep.original_row_count)} rows × 12 columns`,
      script: "src/data/validate_data.py",
    },
    {
      stage: "2. Validation & Preprocessing",
      purpose: "Standardize schema, validate ranges/categories, and audit IQR outliers.",
      artifact: "data/processed/cleaned_data.csv",
      stats: `${formatIndianNumber(prep.final_row_count)} rows · ${prep.missing_values_total_after} missing · ${prep.duplicates_identified} duplicates`,
      script: "src/data/preprocess.py",
    },
    {
      stage: "3. Feature Engineering & Splitting",
      purpose: "Build 6 pre-dispatch features, enforce leakage guards, and fit encoders on train only.",
      artifact: "data/splits/{train,validation,test}.csv",
      stats: `${formatIndianNumber(feat.train_rows)} / ${formatIndianNumber(feat.validation_rows)} / ${formatIndianNumber(feat.test_rows)} split · ${feat.encoded_feature_count} dims`,
      script: "src/features/build_features.py",
    },
    {
      stage: "4. Model Training & Selection",
      purpose: "Train 5 classifiers with 5-fold stratified CV and select on validation ROC-AUC.",
      artifact: "models/best_model.pkl",
      stats: `Selected: ${meta.model_name}`,
      script: "src/models/train_model.py",
    },
    {
      stage: "5. Held-Out Evaluation",
      purpose: "Evaluate selected model once on untouched test split with subgroup & error analysis.",
      artifact: "reports/metrics.json",
      stats: `Test ROC-AUC ${meta.test_metrics.roc_auc.toFixed(4)} · Acc ${(meta.test_metrics.accuracy * 100).toFixed(2)}%`,
      script: "src/models/evaluate_model.py",
    },
    {
      stage: "6. Portable Model Export",
      purpose: "Serialize exact scaler, one-hot encoder, and trees to zero-dependency JSON.",
      artifact: "web/public/models/model_export.json",
      stats: "93.0 KB · 1,650 / 1,650 test parity",
      script: "src/models/export_model.py",
    },
    {
      stage: "7. Serverless Inference",
      purpose: "Execute real-time predictions in TypeScript inside Vercel Next.js Route Handlers.",
      artifact: "web/lib/ml-inference.ts",
      stats: "Stateless · Zod validated",
      script: "web/app/api/predict/route.ts",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-slate-900">
          ML &amp; Inference Architecture Pipeline
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Offline training and artifact generation run deterministically via{" "}
          <code>run_pipeline.py</code>; production inference executes offline-trained artifacts in
          stateless serverless functions.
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
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="text-sm font-semibold text-slate-900">{s.stage}</span>
              </div>
              <p className="text-xs text-slate-600">{s.purpose}</p>
              <div className="text-[11px] text-slate-500">
                Artifact: <code>{s.artifact}</code>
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
