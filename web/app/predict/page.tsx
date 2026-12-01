"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { formatINR, inrToModelUnits, modelUnitsToInr, REFERENCE_USD_TO_INR } from "@/lib/currency";
import type { ProductImportance, PredictionResult, ShipmentMode, WarehouseBlock } from "@/types/shipintel";

interface FormState {
  warehouse_block: WarehouseBlock;
  mode_of_shipment: ShipmentMode;
  cost_inr: number;
  prior_purchases: number;
  product_importance: ProductImportance;
  discount_offered: number;
  weight_in_gms: number;
}

const DEFAULT_FORM: FormState = {
  warehouse_block: "F",
  mode_of_shipment: "Ship",
  cost_inr: modelUnitsToInr(210), // ₹17,640
  prior_purchases: 3,
  product_importance: "medium",
  discount_offered: 5,
  weight_in_gms: 4200,
};

const PRESETS: Array<{ label: string; data: FormState }> = [
  {
    label: "Standard Sea Freight",
    data: {
      warehouse_block: "F",
      mode_of_shipment: "Ship",
      cost_inr: modelUnitsToInr(220),
      prior_purchases: 4,
      product_importance: "medium",
      discount_offered: 4,
      weight_in_gms: 4800,
    },
  },
  {
    label: "Promotional Air Parcel",
    data: {
      warehouse_block: "D",
      mode_of_shipment: "Flight",
      cost_inr: modelUnitsToInr(185),
      prior_purchases: 2,
      product_importance: "high",
      discount_offered: 24,
      weight_in_gms: 1650,
    },
  },
  {
    label: "Repeat Buyer Road",
    data: {
      warehouse_block: "B",
      mode_of_shipment: "Road",
      cost_inr: modelUnitsToInr(265),
      prior_purchases: 6,
      product_importance: "low",
      discount_offered: 7,
      weight_in_gms: 2900,
    },
  },
];

interface HistoryItem {
  timestamp: string;
  input: FormState;
  result: PredictionResult;
}

export default function PredictPage() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [whatIf, setWhatIf] = useState<FormState>(DEFAULT_FORM);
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
      const saved = localStorage.getItem("shipintel_local_history_v2");
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toApiPayload = (s: FormState) => ({
    warehouse_block: s.warehouse_block,
    mode_of_shipment: s.mode_of_shipment,
    cost_of_the_product: inrToModelUnits(s.cost_inr),
    prior_purchases: s.prior_purchases,
    product_importance: s.product_importance,
    discount_offered: s.discount_offered,
    weight_in_gms: s.weight_in_gms,
  });

  async function handlePredict(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toApiPayload(form)),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to analyze shipment. Please verify all inputs.");
      } else {
        setResult(data);
        setWhatIf(form);
        setCompareRes(null);
        const next = [
          { timestamp: new Date().toLocaleTimeString(), input: form, result: data },
          ...history,
        ].slice(0, 5);
        setHistory(next);
        try {
          localStorage.setItem("shipintel_local_history_v2", JSON.stringify(next));
        } catch {
          // Ignore storage quota
        }
      }
    } catch {
      setError("Network error while connecting to prediction service.");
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
        body: JSON.stringify({
          baseline: toApiPayload(form),
          modified: toApiPayload(whatIf),
        }),
      });
      if (res.ok) {
        setCompareRes(await res.json());
      }
    } finally {
      setCompareLoading(false);
    }
  }

  const changedAttributes = (() => {
    const diffs: string[] = [];
    if (form.mode_of_shipment !== whatIf.mode_of_shipment) {
      diffs.push(`Mode: ${form.mode_of_shipment} -> ${whatIf.mode_of_shipment}`);
    }
    if (form.warehouse_block !== whatIf.warehouse_block) {
      diffs.push(`Warehouse: ${form.warehouse_block} -> ${whatIf.warehouse_block}`);
    }
    if (form.cost_inr !== whatIf.cost_inr) {
      diffs.push(`Value: ${formatINR(form.cost_inr)} -> ${formatINR(whatIf.cost_inr)}`);
    }
    if (form.discount_offered !== whatIf.discount_offered) {
      diffs.push(`Discount: ${form.discount_offered}% -> ${whatIf.discount_offered}%`);
    }
    if (form.weight_in_gms !== whatIf.weight_in_gms) {
      diffs.push(`Weight: ${form.weight_in_gms.toLocaleString("en-IN")}g -> ${whatIf.weight_in_gms.toLocaleString("en-IN")}g`);
    }
    return diffs;
  })();

  const riskBadgeClass =
    result?.risk_band === "Low Risk"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : result?.risk_band === "Moderate Risk"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-red-50 text-red-700 border-red-200";

  return (
    <div className="space-y-6">
      {/* Sample Presets */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-900">Quick Shipment Presets</div>
          <div className="text-xs text-slate-500">
            Load representative order profiles to evaluate delivery risk immediately
          </div>
        </div>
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

      {/* Two-Column Flagship Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Shipment Details */}
        <form
          onSubmit={handlePredict}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Shipment Details</h2>
              <p className="text-xs text-slate-500">Enter pre-dispatch order parameters</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setForm(DEFAULT_FORM);
                setResult(null);
                setCompareRes(null);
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
                  setForm({ ...form, warehouse_block: e.target.value as WarehouseBlock })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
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
                  setForm({ ...form, mode_of_shipment: e.target.value as ShipmentMode })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              >
                <option value="Ship">Ship (Sea Freight)</option>
                <option value="Flight">Flight (Air Express)</option>
                <option value="Road">Road (Surface)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Product Value (₹ INR)
              <input
                type="number"
                min={REFERENCE_USD_TO_INR}
                max={840000}
                step={1}
                value={form.cost_inr}
                onChange={(e) => setForm({ ...form, cost_inr: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                required
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                {formatINR(form.cost_inr || 0)} (ref: 1 model unit = ₹{REFERENCE_USD_TO_INR})
              </span>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Shipment Weight (grams)
              <input
                type="number"
                min={1}
                max={100000}
                value={form.weight_in_gms}
                onChange={(e) => setForm({ ...form, weight_in_gms: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                required
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                {(form.weight_in_gms / 1000).toFixed(2)} kg
              </span>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Discount (%)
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
              Prev. Purchases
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
              Priority
              <select
                value={form.product_importance}
                onChange={(e) =>
                  setForm({ ...form, product_importance: e.target.value as ProductImportance })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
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
            {loading ? "Analyzing Shipment..." : "Analyze Shipment"}
          </button>
        </form>

        {/* Right: Delivery Risk Assessment */}
        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
              <Info className="h-8 w-8 mx-auto text-blue-500 mb-2.5" />
              <div className="font-semibold text-slate-900 text-sm">
                Delivery Risk Assessment Ready
              </div>
              <p className="text-xs mt-1 max-w-md mx-auto">
                Enter shipment details or select a preset on the left, then click{" "}
                <strong>Analyze Shipment</strong> to compute an estimated delivery risk score.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {result.predicted_class === 0 ? (
                    <div className="h-10 w-10 rounded-full bg-emerald-50 flex items-center justify-center">
                      <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    </div>
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-red-50 flex items-center justify-center">
                      <AlertTriangle className="h-6 w-6 text-red-600" />
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-medium text-slate-500">Prediction Summary</div>
                    <div className="text-xl font-semibold text-slate-900">
                      {result.predicted_label}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${riskBadgeClass}`}
                >
                  {result.risk_band}
                </span>
              </div>

              {/* Scores & Probability Bar */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
                    <div className="text-xs text-emerald-800 font-medium">
                      Estimated On-Time Score
                    </div>
                    <div className="text-2xl font-semibold text-emerald-700 mt-1">
                      {(result.probability_on_time * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-red-50/70 border border-red-200">
                    <div className="text-xs text-red-800 font-medium">
                      Estimated Delay Risk
                    </div>
                    <div className="text-2xl font-semibold text-red-700 mt-1">
                      {(result.probability_delayed * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${result.probability_on_time * 100}%` }}
                  />
                  <div
                    className="h-full bg-red-500 transition-all"
                    style={{ width: `${result.probability_delayed * 100}%` }}
                  />
                </div>
              </div>

              {/* Model-Based Sensitivity */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Model-Based Sensitivity Insights
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {result.local_sensitivity.map((s) => (
                    <div
                      key={s.feature}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="font-medium text-slate-800">{s.scenario}</div>
                      <div
                        className={`font-mono font-semibold mt-1 ${
                          s.delta_delay_probability < 0 ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {s.delta_delay_probability >= 0 ? "+" : ""}
                        {(s.delta_delay_probability * 100).toFixed(2)} pp risk
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Operational Considerations */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Operational Considerations
                </h3>
                <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1">
                  {result.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>

              <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
                Model scores are estimates based on historical data (Low &lt; 35%, Moderate 35–65%,
                Elevated &gt; 65%) and are not guaranteed delivery probabilities.
              </div>
            </div>
          )}

          {/* Scenario Comparison */}
          {result && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-teal-600" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Scenario Comparison</h3>
                    <p className="text-[11px] text-slate-500">
                      Model-based sensitivity analysis, not guaranteed operational outcomes
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCompare}
                  disabled={compareLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium"
                >
                  {compareLoading ? "Comparing..." : "Compare Scenario"}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <label className="text-xs text-slate-600">
                  Mode
                  <select
                    value={whatIf.mode_of_shipment}
                    onChange={(e) =>
                      setWhatIf({ ...whatIf, mode_of_shipment: e.target.value as ShipmentMode })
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
                      setWhatIf({ ...whatIf, warehouse_block: e.target.value as WarehouseBlock })
                    }
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                  >
                    {["A", "B", "C", "D", "F"].map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-600">
                  Value (₹)
                  <input
                    type="number"
                    min={REFERENCE_USD_TO_INR}
                    max={840000}
                    value={whatIf.cost_inr}
                    onChange={(e) => setWhatIf({ ...whatIf, cost_inr: Number(e.target.value) })}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  Discount (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={whatIf.discount_offered}
                    onChange={(e) =>
                      setWhatIf({ ...whatIf, discount_offered: Number(e.target.value) })
                    }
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
                    onChange={(e) =>
                      setWhatIf({ ...whatIf, weight_in_gms: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </label>
              </div>

              {changedAttributes.length > 0 && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {changedAttributes.map((c) => (
                    <span
                      key={c}
                      className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {compareRes && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <div className="text-slate-500">Original Risk</div>
                      <div className="text-base font-semibold text-slate-900">
                        {(compareRes.baseline.probability_delayed * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ArrowRight className="h-4 w-4 text-slate-400 shrink-0 hidden sm:block" />
                      <div>
                        <div className="text-slate-500">Modified Risk</div>
                        <div className="text-base font-semibold text-slate-900">
                          {(compareRes.modified.probability_delayed * 100).toFixed(2)}%
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Net Change</div>
                      <div
                        className={`text-base font-semibold ${
                          compareRes.delta_delay_probability < 0
                            ? "text-emerald-700"
                            : compareRes.delta_delay_probability > 0
                            ? "text-red-700"
                            : "text-slate-700"
                        }`}
                      >
                        {compareRes.delta_delay_probability >= 0 ? "+" : ""}
                        {(compareRes.delta_delay_probability * 100).toFixed(2)} pp
                      </div>
                    </div>
                  </div>
                  {Math.abs(compareRes.delta_delay_probability) < 0.005 && (
                    <div className="text-[11px] text-slate-500">
                      This modification has minimal impact (&lt; 0.5 percentage points) on the
                      model&apos;s estimated delay risk.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Local Browser Assessment History */}
          {history.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Recent Assessments (Browser Local)
              </h3>
              <div className="space-y-1.5 text-xs">
                {history.map((h, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-600">
                      [{h.timestamp}] Block {h.input.warehouse_block} · {h.input.mode_of_shipment} ·{" "}
                      {formatINR(h.input.cost_inr)} · {h.input.discount_offered}% off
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
