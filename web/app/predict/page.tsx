"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, RotateCcw, Sliders } from "lucide-react";
import type { PredictionInput, PredictionResult } from "@/types/shipintel";

const DEFAULT_INPUT: PredictionInput = {
  warehouse_block: "F",
  mode_of_shipment: "Ship",
  cost_of_the_product: 210,
  prior_purchases: 3,
  product_importance: "medium",
  discount_offered: 5,
  weight_in_gms: 4200,
};

const PRESETS: Array<{ label: string; data: PredictionInput }> = [
  {
    label: "Low-Discount Heavy Sea Freight",
    data: {
      warehouse_block: "F",
      mode_of_shipment: "Ship",
      cost_of_the_product: 220,
      prior_purchases: 4,
      product_importance: "medium",
      discount_offered: 4,
      weight_in_gms: 4800,
    },
  },
  {
    label: "High-Discount Light Air Parcel",
    data: {
      warehouse_block: "D",
      mode_of_shipment: "Flight",
      cost_of_the_product: 185,
      prior_purchases: 2,
      product_importance: "high",
      discount_offered: 24,
      weight_in_gms: 1650,
    },
  },
  {
    label: "Repeat Buyer Standard Road",
    data: {
      warehouse_block: "B",
      mode_of_shipment: "Road",
      cost_of_the_product: 265,
      prior_purchases: 6,
      product_importance: "low",
      discount_offered: 7,
      weight_in_gms: 2900,
    },
  },
];

interface HistoryItem {
  timestamp: string;
  input: PredictionInput;
  result: PredictionResult;
}

export default function PredictPage() {
  const [form, setForm] = useState<PredictionInput>(DEFAULT_INPUT);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [whatIf, setWhatIf] = useState<PredictionInput>(DEFAULT_INPUT);
  const [compareRes, setCompareRes] = useState<{
    baseline: PredictionResult;
    modified: PredictionResult;
    delta_delay_probability: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("shipintel_local_history");
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  async function handlePredict(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Prediction request failed");
      } else {
        setResult(data);
        setWhatIf(form);
        setCompareRes(null);
        const next = [{ timestamp: new Date().toLocaleTimeString(), input: form, result: data }, ...history].slice(0, 5);
        setHistory(next);
        try {
          localStorage.setItem("shipintel_local_history", JSON.stringify(next));
        } catch {
          // Ignore storage quota
        }
      }
    } catch {
      setError("Network error while calling /api/predict");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompare() {
    setCompareLoading(true);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseline: form, modified: whatIf }),
      });
      if (res.ok) {
        setCompareRes(await res.json());
      }
    } finally {
      setCompareLoading(false);
    }
  }

  const riskBadgeClass =
    result?.risk_band === "Low Risk"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : result?.risk_band === "Moderate Risk"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-red-50 text-red-700 border-red-200";

  return (
    <div className="space-y-6">
      {/* Presets */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-medium text-slate-700">Sample Shipment Presets:</div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setForm(p.data);
                setWhatIf(p.data);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form */}
        <form
          onSubmit={handlePredict}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Pre-Dispatch Shipment Inputs</h2>
            <button
              type="button"
              onClick={() => {
                setForm(DEFAULT_INPUT);
                setResult(null);
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Warehouse Block
              <select
                value={form.warehouse_block}
                onChange={(e) =>
                  setForm({ ...form, warehouse_block: e.target.value as PredictionInput["warehouse_block"] })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {["A", "B", "C", "D", "F"].map((b) => (
                  <option key={b} value={b}>
                    Block {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Shipment Mode
              <select
                value={form.mode_of_shipment}
                onChange={(e) =>
                  setForm({ ...form, mode_of_shipment: e.target.value as PredictionInput["mode_of_shipment"] })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {["Ship", "Flight", "Road"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Product Cost (USD)
              <input
                type="number"
                min={1}
                max={10000}
                value={form.cost_of_the_product}
                onChange={(e) => setForm({ ...form, cost_of_the_product: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Weight (grams)
              <input
                type="number"
                min={1}
                max={100000}
                value={form.weight_in_gms}
                onChange={(e) => setForm({ ...form, weight_in_gms: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Discount Offered
              <input
                type="number"
                min={0}
                max={100}
                value={form.discount_offered}
                onChange={(e) => setForm({ ...form, discount_offered: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Prior Purchases
              <input
                type="number"
                min={0}
                max={100}
                value={form.prior_purchases}
                onChange={(e) => setForm({ ...form, prior_purchases: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Importance
              <select
                value={form.product_importance}
                onChange={(e) =>
                  setForm({
                    ...form,
                    product_importance: e.target.value as PredictionInput["product_importance"],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm disabled:opacity-60 transition-colors"
          >
            {loading ? "Running Trained Model..." : "Predict Delivery"}
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Only pre-dispatch features are used. <code>Customer_rating</code>,{" "}
            <code>Customer_care_calls</code>, <code>Gender</code>, and <code>ID</code> are excluded
            to prevent data leakage.
          </p>
        </form>

        {/* Prediction Output */}
        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
              <Info className="h-8 w-8 mx-auto text-blue-500 mb-2" />
              <div className="font-medium text-slate-800">Ready for Pre-Dispatch Inference</div>
              <p className="text-xs mt-1">
                Adjust shipment attributes or choose a preset, then click{" "}
                <strong>Predict Delivery</strong>.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {result.predicted_class === 0 ? (
                    <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-7 w-7 text-red-600" />
                  )}
                  <div>
                    <div className="text-xs text-slate-500">
                      {result.model_name} v{result.model_version}
                    </div>
                    <div className="text-xl font-bold text-slate-900">{result.predicted_label}</div>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${riskBadgeClass}`}>
                  {result.risk_band}
                </span>
              </div>

              {/* Probabilities */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
                  <div className="text-xs text-emerald-800 font-medium">On-Time Probability</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {(result.probability_on_time * 100).toFixed(2)}%
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-red-50/70 border border-red-200">
                  <div className="text-xs text-red-800 font-medium">Delayed Probability</div>
                  <div className="text-2xl font-bold text-red-700 mt-1">
                    {(result.probability_delayed * 100).toFixed(2)}%
                  </div>
                </div>
              </div>

              {/* Local Sensitivity Scenarios */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Model-Based Local Sensitivity Checks
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {result.local_sensitivity.map((s) => (
                    <div key={s.feature} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      <div className="font-medium text-slate-800">{s.scenario}</div>
                      <div
                        className={`font-mono font-semibold mt-1 ${
                          s.delta_delay_probability < 0 ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {s.delta_delay_probability >= 0 ? "+" : ""}
                        {(s.delta_delay_probability * 100).toFixed(2)}% delay risk
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Operational Recommendations */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Operational Notes
                </h3>
                <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1">
                  {result.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>

              <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <strong>Limitation Note:</strong> Probabilities are uncalibrated classifier scores
                (Low Risk &lt; 35%, Moderate 35–65%, High &gt; 65%) and reflect historical{" "}
                <code>Train.csv</code> patterns rather than live carrier telemetry.
              </div>
            </div>
          )}

          {/* What-If Comparison Tool */}
          {result && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    What-If Scenario Comparison (Model-Based)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCompare}
                  disabled={compareLoading}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium"
                >
                  {compareLoading ? "Comparing..." : "Compare Scenario"}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="text-xs text-slate-600">
                  Mode
                  <select
                    value={whatIf.mode_of_shipment}
                    onChange={(e) =>
                      setWhatIf({ ...whatIf, mode_of_shipment: e.target.value as PredictionInput["mode_of_shipment"] })
                    }
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                  >
                    <option value="Ship">Ship</option>
                    <option value="Flight">Flight</option>
                    <option value="Road">Road</option>
                  </select>
                </label>
                <label className="text-xs text-slate-600">
                  Warehouse
                  <select
                    value={whatIf.warehouse_block}
                    onChange={(e) =>
                      setWhatIf({ ...whatIf, warehouse_block: e.target.value as PredictionInput["warehouse_block"] })
                    }
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                  >
                    {["A", "B", "C", "D", "F"].map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-600">
                  Discount
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={whatIf.discount_offered}
                    onChange={(e) => setWhatIf({ ...whatIf, discount_offered: Number(e.target.value) })}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  Weight (g)
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={whatIf.weight_in_gms}
                    onChange={(e) => setWhatIf({ ...whatIf, weight_in_gms: Number(e.target.value) })}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </label>
              </div>

              {compareRes && (
                <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Baseline Delay Prob</div>
                    <div className="font-bold text-slate-900">
                      {(compareRes.baseline.probability_delayed * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Modified Delay Prob</div>
                    <div className="font-bold text-slate-900">
                      {(compareRes.modified.probability_delayed * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Net Change</div>
                    <div
                      className={`font-bold ${
                        compareRes.delta_delay_probability <= 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {compareRes.delta_delay_probability >= 0 ? "+" : ""}
                      {(compareRes.delta_delay_probability * 100).toFixed(2)}%
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Local Browser History */}
          {history.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Local Browser Prediction History (Last 5)
              </h3>
              <div className="space-y-1.5 text-xs">
                {history.map((h, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-600">
                      [{h.timestamp}] Block {h.input.warehouse_block} · {h.input.mode_of_shipment} ·
                      Disc {h.input.discount_offered} · {h.input.weight_in_gms}g
                    </span>
                    <span className="font-semibold text-slate-900">
                      {h.result.predicted_label} ({(h.result.probability_delayed * 100).toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
