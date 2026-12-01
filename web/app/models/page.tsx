import React from "react";
import { readPublicJson } from "@/lib/data-loader";
import { HorizontalBarChart, LineCurveChart } from "@/components/charts/SvgCharts";

export const dynamic = "force-static";

interface CandidateEntry {
  model_name: string;
  cv_roc_auc_mean: number;
  cv_roc_auc_std: number;
  train_time_sec: number;
  validation_metrics: {
    accuracy: number;
    balanced_accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    roc_auc: number;
  };
}

interface MetricsData {
  selected_model: string;
  selection_criterion: string;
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
    error_analysis: {
      false_positives: number;
      false_negatives: number;
    };
    roc_curve: Array<{ fpr: number; tpr: number }>;
    pr_curve: Array<{ recall: number; precision: number }>;
  };
}

interface MetadataData {
  known_limitations: string[];
  split_sizes: { train: number; validation: number; test: number };
}

interface FeatureImpData {
  encoded_features: Array<{
    feature: string;
    permutation_importance_mean: number;
  }>;
}

export default function ModelsPage() {
  const metrics = readPublicJson<MetricsData>("data/metrics.json");
  const metadata = readPublicJson<MetadataData>("models/model_metadata.json");
  const featImp = readPublicJson<FeatureImpData>("data/feature_importance.json");
  const tm = metrics.test_evaluation.metrics;
  const cm = tm.confusion_matrix;

  return (
    <div className="space-y-6">
      {/* Selection Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          Selected Model: {metrics.selected_model}
        </div>
        <h2 className="text-lg font-bold text-slate-900 mt-1">
          Model Comparison &amp; Held-Out Test Evaluation
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Candidate models were tuned using 5-fold CV on the training split (n ={" "}
          {metadata.split_sizes.train.toLocaleString()}) and compared on the validation split (n ={" "}
          {metadata.split_sizes.validation.toLocaleString()}). Only the selected model was
          evaluated once on the untouched test split (n ={" "}
          {metrics.test_evaluation.test_samples.toLocaleString()}).
        </p>
      </div>

      {/* Validation Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Candidate Model Comparison (Validation Set, n ={" "}
            {metadata.split_sizes.validation.toLocaleString()})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4">Algorithm</th>
                <th className="py-3 px-3">CV ROC-AUC (5-fold)</th>
                <th className="py-3 px-3">Val ROC-AUC</th>
                <th className="py-3 px-3">Val Accuracy</th>
                <th className="py-3 px-3">Val F1</th>
                <th className="py-3 px-3">Val Precision</th>
                <th className="py-3 px-3">Val Recall</th>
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
                    <td className="py-3 px-3 font-mono">{c.validation_metrics.f1.toFixed(4)}</td>
                    <td className="py-3 px-3 font-mono">
                      {c.validation_metrics.precision.toFixed(4)}
                    </td>
                    <td className="py-3 px-3 font-mono">{c.validation_metrics.recall.toFixed(4)}</td>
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
                <div className="font-bold text-slate-900 mt-0.5 font-mono">{val}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Test Set Confusion Matrix (n = {metrics.test_evaluation.test_samples.toLocaleString()})
          </h3>
          <div className="grid grid-cols-2 gap-3 text-center text-xs">
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-emerald-700 font-medium">True Negative (On-Time)</div>
              <div className="text-2xl font-bold text-emerald-900 mt-1">{cm[0][0]}</div>
            </div>
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-700 font-medium">False Positive</div>
              <div className="text-2xl font-bold text-amber-900 mt-1">{cm[0][1]}</div>
            </div>
            <div className="p-4 rounded-lg bg-red-50 border border-red-200">
              <div className="text-red-700 font-medium">False Negative</div>
              <div className="text-2xl font-bold text-red-900 mt-1">{cm[1][0]}</div>
            </div>
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
              <div className="text-blue-700 font-medium">True Positive (Delayed)</div>
              <div className="text-2xl font-bold text-blue-900 mt-1">{cm[1][1]}</div>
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

      {/* Top Encoded Features + Limitations */}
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

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Known Model Limitations</h3>
          <ul className="text-xs text-slate-600 list-disc pl-5 space-y-2">
            {metadata.known_limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
