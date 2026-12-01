"use client";

import React, { useEffect, useState } from "react";
import { formatIndianNumber, formatModelCostAsINR } from "@/lib/currency";
import { SimpleBarChart } from "@/components/charts/SvgCharts";

interface AnalyticsData {
  total_shipments: number;
  on_time_rate: number;
  delayed_rate: number;
  on_time_count: number;
  delayed_count: number;
  warehouse_performance: Array<{ warehouse: string; total: number; delay_rate: number }>;
  mode_performance: Array<{ mode: string; total: number; delay_rate: number }>;
  importance_performance: Array<{ importance: string; total: number; delay_rate: number }>;
  discount_performance: Array<{ band: string; total: number; delay_rate: number }>;
  weight_performance: Array<{ band: string; total: number; delay_rate: number }>;
  cost_performance: Array<{ band: string; total: number; delay_rate: number }>;
}

const COST_BAND_INR: Record<string, string> = {
  "$96-150": `${formatModelCostAsINR(96)}–${formatModelCostAsINR(150)}`,
  "$151-200": `${formatModelCostAsINR(151)}–${formatModelCostAsINR(200)}`,
  "$201-250": `${formatModelCostAsINR(201)}–${formatModelCostAsINR(250)}`,
  "$251-310": `${formatModelCostAsINR(251)}–${formatModelCostAsINR(310)}`,
};

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then(setData);
  }, []);

  if (!data) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2, 3, 4].map((k) => (
          <div
            key={k}
            className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Historical Logistics Analytics
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Computed from {formatIndianNumber(data.total_shipments)} historical shipment records.
            Product value bands are converted to INR at the reference rate (1 unit = ₹84).
          </p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200 self-start sm:self-auto">
          n = {formatIndianNumber(data.total_shipments)} orders
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Delay Rate by Discount Band
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Orders above 10% discount exhibit a 100% historical delay rate (n = 2,647)
          </p>
          <SimpleBarChart
            data={data.discount_performance.map((d) => ({
              label: `${d.band}%`,
              value: d.delay_rate * 100,
              sublabel: `n=${formatIndianNumber(d.total)}`,
              color: d.delay_rate > 0.9 ? "#DC2626" : "#2563EB",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Delay Rate by Shipment Weight
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Delay concentration across parcel weight tiers (grams)
          </p>
          <SimpleBarChart
            data={data.weight_performance.map((w) => ({
              label: w.band,
              value: w.delay_rate * 100,
              sublabel: `n=${formatIndianNumber(w.total)}`,
              color: "#0D9488",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Delay Rate by Product Value (INR)
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Historical delay percentage across INR product value bands
          </p>
          <SimpleBarChart
            data={data.cost_performance.map((c) => ({
              label: COST_BAND_INR[c.band] ?? c.band,
              value: c.delay_rate * 100,
              sublabel: `n=${formatIndianNumber(c.total)}`,
              color: "#0F172A",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Delay Rate by Product Importance
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            High-priority items show slightly higher delay rates (64.98%, n = 948)
          </p>
          <SimpleBarChart
            data={data.importance_performance.map((i) => ({
              label: i.importance.charAt(0).toUpperCase() + i.importance.slice(1),
              value: i.delay_rate * 100,
              sublabel: `n=${formatIndianNumber(i.total)}`,
              color: "#2563EB",
            }))}
          />
        </div>
      </div>

      {/* Distribution Plots */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Detailed Distribution &amp; Correlation Views
          </h3>
          <p className="text-xs text-slate-500">
            Static exploratory distributions generated from the cleaned benchmark dataset
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { file: "discount_vs_delivery.png", title: "Discount Offered vs Delivery Outcome" },
            { file: "weight_distribution.png", title: "Shipment Weight Distribution by Outcome" },
            { file: "product_cost_distribution.png", title: "Product Value Distribution by Outcome" },
            { file: "correlation_heatmap.png", title: "Numeric Feature Correlation Matrix" },
          ].map((fig) => (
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
