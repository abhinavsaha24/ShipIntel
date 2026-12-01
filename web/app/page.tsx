import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Database, Layers, TrendingUp } from "lucide-react";
import { readPublicJson } from "@/lib/data-loader";
import { HorizontalBarChart, SimpleBarChart } from "@/components/charts/SvgCharts";

export const dynamic = "force-static";

interface AnalyticsSummary {
  total_shipments: number;
  on_time_count: number;
  delayed_count: number;
  on_time_rate: number;
  delayed_rate: number;
  warehouse_performance: Array<{ warehouse: string; total: number; delay_rate: number }>;
  mode_performance: Array<{ mode: string; total: number; delay_rate: number }>;
}

interface ModelMetadata {
  model_name: string;
  model_version: string;
  test_metrics: { accuracy: number; f1: number; roc_auc: number };
  split_sizes: { train: number; validation: number; test: number };
}

interface MetricsPayload {
  candidates: Array<{ model_name: string }>;
}

interface FeatureImportancePayload {
  grouped_raw_features: Array<{
    raw_feature: string;
    aggregated_permutation_importance: number;
  }>;
}

export default function OverviewPage() {
  const analytics = readPublicJson<AnalyticsSummary>("data/analytics_summary.json");
  const metadata = readPublicJson<ModelMetadata>("models/model_metadata.json");
  const metrics = readPublicJson<MetricsPayload>("data/metrics.json");
  const featImp = readPublicJson<FeatureImportancePayload>("data/feature_importance.json");

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Logistics Intelligence Overview
          </div>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            ShipIntel — E-Commerce Delivery Prediction &amp; Analytics
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Pre-dispatch delay risk prediction trained on {analytics.total_shipments.toLocaleString()}{" "}
            historical e-commerce shipments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            href="/predict"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Run Prediction <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/analytics"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Explore Analytics
          </Link>
        </div>
      </div>

      {/* KPI Grid (Clearly separating Historical Dataset vs Model Evaluation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>HISTORICAL DATASET</span>
            <Database className="h-4 w-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {analytics.total_shipments.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 mt-1">Total historical shipment records</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>HISTORICAL ON-TIME RATE</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-2">
            {(analytics.on_time_rate * 100).toFixed(2)}%
          </div>
          <div className="text-xs text-slate-600 mt-1">
            {analytics.on_time_count.toLocaleString()} on-time deliveries
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>HISTORICAL DELAY RATE</span>
            <Clock className="h-4 w-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-700 mt-2">
            {(analytics.delayed_rate * 100).toFixed(2)}%
          </div>
          <div className="text-xs text-slate-600 mt-1">
            {analytics.delayed_count.toLocaleString()} delayed deliveries
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>MODEL TEST ROC-AUC</span>
            <TrendingUp className="h-4 w-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {metadata.test_metrics.roc_auc.toFixed(4)}
          </div>
          <div className="text-xs text-slate-600 mt-1">
            {metadata.model_name} ({metrics.candidates.length} models trained)
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Historical Delivery Outcome Distribution
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Target distribution across all {analytics.total_shipments.toLocaleString()} records
          </p>
          <SimpleBarChart
            data={[
              {
                label: "On-Time (0)",
                value: analytics.on_time_rate * 100,
                sublabel: `n=${analytics.on_time_count.toLocaleString()}`,
                color: "#16A34A",
              },
              {
                label: "Delayed (1)",
                value: analytics.delayed_rate * 100,
                sublabel: `n=${analytics.delayed_count.toLocaleString()}`,
                color: "#DC2626",
              },
            ]}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Historical Delay Rate by Warehouse Block
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Percentage of delayed shipments per warehouse block
          </p>
          <SimpleBarChart
            data={analytics.warehouse_performance.map((w) => ({
              label: `Block ${w.warehouse}`,
              value: w.delay_rate * 100,
              sublabel: `n=${w.total.toLocaleString()}`,
              color: "#0F172A",
            }))}
          />
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Delay Rate by Shipment Mode
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Historical delay rate across Ship, Flight, and Road
          </p>
          <SimpleBarChart
            data={analytics.mode_performance.map((m) => ({
              label: m.mode,
              value: m.delay_rate * 100,
              sublabel: `n=${m.total.toLocaleString()}`,
              color: "#0D9488",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Global Feature Importance (Permutation ROC-AUC Drop)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Aggregated validation-set permutation importance for pre-dispatch inputs
          </p>
          <HorizontalBarChart
            data={featImp.grouped_raw_features.map((g) => ({
              label: g.raw_feature.replace(/_/g, " "),
              value: g.aggregated_permutation_importance,
            }))}
          />
        </div>
      </div>

      {/* Pipeline & Insights Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Key Dataset Insights</h3>
          </div>
          <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
            <li>
              <strong>Zero missing values or duplicates</strong> across all 10,999 historical
              records.
            </li>
            <li>
              <strong>Strict leakage prevention:</strong> Excluded{" "}
              <code>ID</code>, <code>Customer_care_calls</code>, <code>Customer_rating</code>, and{" "}
              <code>Gender</code> from the predictive model.
            </li>
            <li>
              <strong>Structural discount pattern:</strong> Shipments with{" "}
              <code>Discount_offered &gt; 10</code> (2,647 rows) are 100% delayed in this dataset.
            </li>
            <li>
              <strong>Consistent across modes:</strong> Ship, Flight, and Road all exhibit ~59–60%
              historical delay rates.
            </li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">ML Pipeline Summary</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-slate-500">Train / Val / Test</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {metadata.split_sizes.train.toLocaleString()} /{" "}
                {metadata.split_sizes.validation.toLocaleString()} /{" "}
                {metadata.split_sizes.test.toLocaleString()}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-slate-500">Test Accuracy / F1</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {(metadata.test_metrics.accuracy * 100).toFixed(2)}% /{" "}
                {metadata.test_metrics.f1.toFixed(4)}
              </div>
            </div>
          </div>
          <div className="pt-1 flex flex-wrap gap-2">
            <Link href="/pipeline" className="text-xs font-medium text-blue-600 hover:underline">
              View Full 9-Stage Pipeline →
            </Link>
            <Link href="/models" className="text-xs font-medium text-blue-600 hover:underline">
              Compare All 5 Models →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
