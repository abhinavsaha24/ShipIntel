import React from "react";
import { REFERENCE_USD_TO_INR } from "@/lib/currency";

export const dynamic = "force-static";

export default function DocsPage() {
  const endpoints = [
    ["GET", "/api/health", "Service status, active model name, version, and runtime."],
    ["POST", "/api/predict", "Run pre-dispatch risk assessment (accepts cost_inr or cost_of_the_product)."],
    ["POST", "/api/compare", "Compare baseline vs. modified shipment scenarios."],
    ["GET", "/api/shipments", "Paginated, filterable, sortable historical shipment records."],
    ["GET", "/api/shipments/[id]", "Retrieve a historical record and compare against model prediction."],
    ["GET", "/api/analytics", "Aggregated warehouse, mode, discount, weight, and cost statistics."],
    ["GET", "/api/dataset", "Browse raw, cleaned, or feature-engineered dataset stages."],
    ["GET", "/api/models", "Candidate model comparison, test metrics, and feature importance."],
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
          Platform Documentation
        </div>
        <h2 className="text-xl font-semibold text-slate-900">
          Methodology, INR Localization &amp; API Reference
        </h2>
        <p className="text-sm text-slate-600">
          Technical reference for ShipIntel&apos;s pre-dispatch inference engine, currency
          conversion layer, and serverless endpoints.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
        <h3 className="text-sm font-semibold text-slate-900">
          INR Currency Localization &amp; Model Integrity
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          The underlying Kaggle dataset records <code>Cost_of_the_Product</code> in abstract/USD-scale
          units (96–310). To present values in Indian Rupees (₹ / INR) using <code>en-IN</code>{" "}
          formatting without altering trained feature relationships, cost thresholds, or
          Python-to-TypeScript parity, ShipIntel uses a static reference conversion rate of{" "}
          <strong>1 model unit = ₹{REFERENCE_USD_TO_INR} INR</strong>. User inputs in INR are
          converted back to model units prior to feature engineering and inference. This is a
          reference rate, not a live foreign-exchange feed.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Serverless API Endpoints</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Method</th>
                <th className="py-2.5 px-4">Endpoint</th>
                <th className="py-2.5 px-4">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {endpoints.map(([method, path, desc]) => (
                <tr key={path}>
                  <td className="py-2.5 px-4 font-mono font-semibold text-blue-700">{method}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-900">{path}</td>
                  <td className="py-2.5 px-4 text-slate-600">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
