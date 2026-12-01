"use client";

import React, { useEffect, useState } from "react";
import { SimpleBarChart } from "@/components/charts/SvgCharts";

interface AnalyticsData {
  total_shipments: number;
  warehouse_performance: Array<{ warehouse: string; total: number; delay_rate: number }>;
  mode_performance: Array<{ mode: string; total: number; delay_rate: number }>;
  importance_performance: Array<{ importance: string; total: number; delay_rate: number }>;
  discount_performance: Array<{ band: string; total: number; delay_rate: number }>;
  weight_performance: Array<{ band: string; total: number; delay_rate: number }>;
  cost_performance: Array<{ band: string; total: number; delay_rate: number }>;
  gender_audit: Array<{ gender: string; total: number; delay_rate: number }>;
  correlations_with_target: Record<string, number>;
}

const EDA_FIGURES = [
  { file: "class_distribution.png", title: "Delivery Outcome Distribution" },
  { file: "warehouse_performance.png", title: "Warehouse Delay Rates" },
  { file: "shipment_mode_vs_delivery.png", title: "Shipment Mode vs Delivery" },
  { file: "discount_vs_delivery.png", title: "Discount vs Delivery (100% Delayed > 10)" },
  { file: "weight_distribution.png", title: "Weight Distribution by Outcome" },
  { file: "product_cost_distribution.png", title: "Product Cost Distribution" },
  { file: "correlation_heatmap.png", title: "Feature Correlation Heatmap" },
  { file: "outlier_analysis.png", title: "IQR Outlier Analysis" },
];

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then(setData);
  }, []);

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading dataset analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-slate-900">
          Historical Logistics Analytics (n = {data.total_shipments.toLocaleString()})
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          All charts below are computed directly from <code>cleaned_data.csv</code> with sample
          sizes (n) shown per category.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Delay Rate by Discount Band
          </h3>
          <SimpleBarChart
            data={data.discount_performance.map((d) => ({
              label: d.band,
              value: d.delay_rate * 100,
              sublabel: `n=${d.total.toLocaleString()}`,
              color: d.delay_rate > 0.9 ? "#DC2626" : "#2563EB",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Delay Rate by Weight Band
          </h3>
          <SimpleBarChart
            data={data.weight_performance.map((w) => ({
              label: w.band,
              value: w.delay_rate * 100,
              sublabel: `n=${w.total.toLocaleString()}`,
              color: "#0D9488",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Delay Rate by Product Cost Band
          </h3>
          <SimpleBarChart
            data={data.cost_performance.map((c) => ({
              label: c.band,
              value: c.delay_rate * 100,
              sublabel: `n=${c.total.toLocaleString()}`,
              color: "#0F172A",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Delay Rate by Product Importance &amp; Fairness Audit
          </h3>
          <SimpleBarChart
            data={[
              ...data.importance_performance.map((i) => ({
                label: i.importance,
                value: i.delay_rate * 100,
                sublabel: `n=${i.total.toLocaleString()}`,
                color: "#2563EB",
              })),
              ...data.gender_audit.map((g) => ({
                label: `Gender:${g.gender}`,
                value: g.delay_rate * 100,
                sublabel: `audit n=${g.total.toLocaleString()}`,
                color: "#64748B",
              })),
            ]}
          />
        </div>
      </div>

      {/* Matplotlib / Seaborn EDA Figures */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Python EDA Figures (Matplotlib / Seaborn)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EDA_FIGURES.map((fig) => (
            <div key={fig.file} className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div className="text-xs font-medium text-slate-800 mb-2">{fig.title}</div>
              <img
                src={`/figures/${fig.file}`}
                alt={fig.title}
                className="w-full h-auto rounded border border-slate-200 bg-white"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
