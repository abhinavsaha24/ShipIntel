import React from "react";
import { readPublicJson } from "@/lib/data-loader";
import { formatIndianNumber } from "@/lib/currency";
import { HorizontalBarChart, LineCurveChart } from "@/components/charts/SvgCharts";

export const dynamic = "force-static";

interface CandidateEntry {
  model_name: string;
  cv_roc_auc_mean: number;
  cv_roc_auc_std: number;
  train_time_sec: number;
  validation_metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    roc_auc: number;
  };
}

interface MetricsData {
  selected_model: string;
  candidates: CandidateEntry[];
  test_evaluation: {
    test_samples: number;
    metrics: {
      accuracy: number;
      balanced_accuracy: number;
      precision: number;
      recall: number;
      f1: number;
      macro_f1: number;
      roc_auc: number;
      average_precision: number;
      confusion_matrix: number[][];
    };
    roc_curve: Array<{ fpr: number; tpr: number }>;
    pr_curve: Array<{ recall: number; precision: number }>;
  };
}

interface MetadataData {
  model_version: string;
  known_limitations: string[];
  split_sizes: { train: number; validation: number; test: number };
}

interface FeatureImpData {
  encoded_features: Array<{
    feature: string;
    permutation_importance_mean: number;
  }>;
}

interface AblationData {
  ablation_experiment: {
    full_model: { test_roc_auc: number; test_accuracy: number; test_brier_score: number };
    without_discount: {
      val_roc_auc: number;
      test_roc_auc: number;
      test_accuracy: number;
      test_brier_score: number;
    };
  };
  ordering_bias_and_distribution_shift: {
    test_id_le_3135: { count: number; accuracy: number; actual_delay_rate: number };
    test_id_gt_3135: { count: number; accuracy: number; roc_auc: number; actual_delay_rate: number };
    temporal_shift_train_3136_to_9000: {
      tail_gt_9000_roc_auc: number;
      tail_gt_9000_accuracy: number;
    };
  };
}

export default function ModelsPage() {
  const metrics = readPublicJson<MetricsData>("data/metrics.json");
  const metadata = readPublicJson<MetadataData>("models/model_metadata.json");
  const featImp = readPublicJson<FeatureImpData>("data/feature_importance.json");
  const ablation = readPublicJson<AblationData>("data/ablation_and_robustness.json");
  const tm = metrics.test_evaluation.metrics;
  const cm = tm.confusion_matrix;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Active Model: {metrics.selected_model} v{metadata.model_version}
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
            Model Performance &amp; Robustness Evaluation
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Tuned via 5-fold CV on {formatIndianNumber(metadata.split_sizes.train)} training rows,
            selected on {formatIndianNumber(metadata.split_sizes.validation)} validation rows, and
            evaluated once on {formatIndianNumber(metrics.test_evaluation.test_samples)} held-out
            test rows.
          </p>
        </div>
        <div className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          Brier Score: {ablation.ablation_experiment.full_model.test_brier_score.toFixed(4)} (uncalibrated)
        </div>
      </div>

      {/* Validation Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Candidate Model Comparison (Validation Split, n ={" "}
            {formatIndianNumber(metadata.split_sizes.validation)})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4">Algorithm</th>
                <th className="py-3 px-3">5-Fold CV ROC-AUC</th>
                <th className="py-3 px-3">Val ROC-AUC</th>
                <th className="py-3 px-3">Val Accuracy</th>
                <th className="py-3 px-3">Val Precision</th>
                <th className="py-3 px-3">Val Recall</th>
                <th className="py-3 px-3">Val F1</th>
                <th className="py-3 px-4">Train Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.candidates.map((c) => {
                const isBest = c.model_name === metrics.selected_model;
                return (
                  <tr key={c.model_name} className={isBest ? "bg-blue-50/60 font-medium" : ""}>
                    <td className="py-3 px-4 text-slate-900">
                      {c.model_name}{" "}
                      {isBest && (
                        <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] bg-blue-600 text-white">
                          Selected
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono">
                      {c.cv_roc_auc_mean.toFixed(4)} ± {c.cv_roc_auc_std.toFixed(4)}
                    </td>
                    <td className="py-3 px-3 font-mono">{c.validation_metrics.roc_auc.toFixed(4)}</td>
                    <td className="py-3 px-3 font-mono">
                      {(c.validation_metrics.accuracy * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 px-3 font-mono">
                      {c.validation_metrics.precision.toFixed(4)}
                    </td>
                    <td className="py-3 px-3 font-mono">{c.validation_metrics.recall.toFixed(4)}</td>
                    <td className="py-3 px-3 font-mono">{c.validation_metrics.f1.toFixed(4)}</td>
                    <td className="py-3 px-4 font-mono">{c.train_time_sec.toFixed(2)}s</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Test Set Metrics + Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Held-Out Test Metrics ({metrics.selected_model})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ["Accuracy", `${(tm.accuracy * 100).toFixed(2)}%`],
              ["Balanced Acc", `${(tm.balanced_accuracy * 100).toFixed(2)}%`],
              ["ROC-AUC", tm.roc_auc.toFixed(4)],
              ["Avg Precision", tm.average_precision.toFixed(4)],
              ["Precision", tm.precision.toFixed(4)],
              ["Recall", tm.recall.toFixed(4)],
              ["F1-Score", tm.f1.toFixed(4)],
              ["Macro F1", tm.macro_f1.toFixed(4)],
            ].map(([label, val]) => (
              <div key={label} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">{label}</div>
                <div className="font-semibold text-slate-900 mt-0.5 font-mono">{val}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Test Set Confusion Matrix (n = {formatIndianNumber(metrics.test_evaluation.test_samples)})
          </h3>
          <div className="grid grid-cols-2 gap-3 text-center text-xs">
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-emerald-700 font-medium">True Negative (On-Time)</div>
              <div className="text-2xl font-semibold text-emerald-900 mt-1">{cm[0][0]}</div>
            </div>
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-700 font-medium">False Positive</div>
              <div className="text-2xl font-semibold text-amber-900 mt-1">{cm[0][1]}</div>
            </div>
            <div className="p-4 rounded-lg bg-red-50 border border-red-200">
              <div className="text-red-700 font-medium">False Negative</div>
              <div className="text-2xl font-semibold text-red-900 mt-1">{cm[1][0]}</div>
            </div>
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
              <div className="text-blue-700 font-medium">True Positive (Delayed)</div>
              <div className="text-2xl font-semibold text-blue-900 mt-1">{cm[1][1]}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ROC & PR Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            ROC Curve (Test AUC = {tm.roc_auc.toFixed(4)})
          </h3>
          <LineCurveChart
            points={metrics.test_evaluation.roc_curve}
            xKey="fpr"
            yKey="tpr"
            xLabel="False Positive Rate"
            yLabel="True Positive Rate"
            color="#2563EB"
            showDiagonal
          />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Precision-Recall Curve (AP = {tm.average_precision.toFixed(4)})
          </h3>
          <LineCurveChart
            points={metrics.test_evaluation.pr_curve}
            xKey="recall"
            yKey="precision"
            xLabel="Recall"
            yLabel="Precision"
            color="#0D9488"
          />
        </div>
      </div>

      {/* Ablation & Distribution Shift + Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Top 10 Encoded Features (Permutation Importance)
          </h3>
          <HorizontalBarChart
            data={featImp.encoded_features.slice(0, 10).map((f) => ({
              label: f.feature,
              value: Math.max(0, f.permutation_importance_mean),
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Ablation &amp; Distribution-Shift Evaluation
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Ablation (No Discount)</div>
              <div className="font-semibold text-slate-900 mt-0.5 font-mono">
                Test AUC {ablation.ablation_experiment.without_discount.test_roc_auc.toFixed(4)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Val AUC {ablation.ablation_experiment.without_discount.val_roc_auc.toFixed(4)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Post-3135 Regime (n=1,179)</div>
              <div className="font-semibold text-slate-900 mt-0.5 font-mono">
                Test AUC {ablation.ordering_bias_and_distribution_shift.test_id_gt_3135.roc_auc.toFixed(4)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Acc {(ablation.ordering_bias_and_distribution_shift.test_id_gt_3135.accuracy * 100).toFixed(2)}%
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-700 mb-1.5">Known Limitations</h4>
            <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1.5">
              {metadata.known_limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
