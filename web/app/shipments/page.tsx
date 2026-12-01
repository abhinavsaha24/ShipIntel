"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Search, X } from "lucide-react";
import type { PredictionResult, ShipmentRecord } from "@/types/shipintel";

export default function ShipmentsPage() {
  const [records, setRecords] = useState<ShipmentRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState("");
  const [warehouse, setWarehouse] = useState("ALL");
  const [mode, setMode] = useState("ALL");
  const [outcome, setOutcome] = useState("ALL");
  const [sortBy, setSortBy] = useState("id");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<{
    record: ShipmentRecord;
    actual_label: string;
    prediction: PredictionResult;
    matches_actual: boolean;
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchShipments = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      q,
      warehouse,
      mode,
      outcome,
      sortBy,
      sortOrder,
      page: String(page),
      pageSize: "15",
    });
    const res = await fetch(`/api/shipments?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setRecords(data.records);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    }
    setLoading(false);
  }, [q, warehouse, mode, outcome, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  async function openDetail(id: number) {
    setDetailLoading(true);
    const res = await fetch(`/api/shipments/${id}`);
    if (res.ok) {
      setDetail(await res.json());
    }
    setDetailLoading(false);
  }

  function downloadFilteredCsv() {
    if (records.length === 0) return;
    const headers = Object.keys(records[0]).join(",");
    const lines = records.map((r) => Object.values(r).join(","));
    const blob = new Blob([[headers, ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shipintel_shipments_page_${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Historical Shipment Record Explorer
            </h2>
            <p className="text-xs text-slate-500">
              Search, filter, and inspect historical records from <code>Train.csv</code>. Click any
              row to compare actual outcome vs. trained model prediction.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadFilteredCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export Page CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Shipment ID..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </div>

          <select
            value={warehouse}
            onChange={(e) => {
              setWarehouse(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">All Warehouses</option>
            {["A", "B", "C", "D", "F"].map((w) => (
              <option key={w} value={w}>
                Block {w}
              </option>
            ))}
          </select>

          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">All Modes</option>
            {["Ship", "Flight", "Road"].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">All Outcomes</option>
            <option value="0">On-Time (0)</option>
            <option value="1">Delayed (1)</option>
          </select>

          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(":");
              setSortBy(sb);
              setSortOrder(so as "asc" | "desc");
            }}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
          >
            <option value="id:asc">ID (Asc)</option>
            <option value="id:desc">ID (Desc)</option>
            <option value="cost_of_the_product:desc">Cost (High → Low)</option>
            <option value="weight_in_gms:desc">Weight (High → Low)</option>
            <option value="discount_offered:desc">Discount (High → Low)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-3">Warehouse</th>
                <th className="py-3 px-3">Mode</th>
                <th className="py-3 px-3">Cost ($)</th>
                <th className="py-3 px-3">Weight (g)</th>
                <th className="py-3 px-3">Discount</th>
                <th className="py-3 px-3">Importance</th>
                <th className="py-3 px-3">Historical Outcome</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Loading shipments...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No matching historical shipments found.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-medium">#{r.id}</td>
                    <td className="py-2.5 px-3">Block {r.warehouse_block}</td>
                    <td className="py-2.5 px-3">{r.mode_of_shipment}</td>
                    <td className="py-2.5 px-3">${r.cost_of_the_product}</td>
                    <td className="py-2.5 px-3">{r.weight_in_gms.toLocaleString()}</td>
                    <td className="py-2.5 px-3">{r.discount_offered}</td>
                    <td className="py-2.5 px-3 capitalize">{r.product_importance}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          r.reached_on_time === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {r.reached_on_time === 0 ? "On-Time" : "Delayed"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(r.id)}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        Predict &amp; Compare
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing page {page} of {totalPages} ({total.toLocaleString()} matching records)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded border border-slate-300 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded border border-slate-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {detail ? `Shipment #${detail.record.id} — Actual vs Model` : "Loading..."}
              </h3>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detail && (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Historical Outcome</div>
                    <div className="font-bold text-slate-900 mt-0.5">{detail.actual_label}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Model Prediction</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {detail.prediction.predicted_label} (
                      {(detail.prediction.probability_delayed * 100).toFixed(1)}% delay)
                    </div>
                  </div>
                </div>
                <div
                  className={`p-3 rounded-lg text-xs font-medium ${
                    detail.matches_actual
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {detail.matches_actual
                    ? "Model prediction matches the historical outcome."
                    : "Model prediction differs from the historical outcome."}
                </div>
                <div className="text-xs text-slate-600 grid grid-cols-2 gap-2">
                  <div>Warehouse: Block {detail.record.warehouse_block}</div>
                  <div>Mode: {detail.record.mode_of_shipment}</div>
                  <div>Cost: ${detail.record.cost_of_the_product}</div>
                  <div>Weight: {detail.record.weight_in_gms}g</div>
                  <div>Discount: {detail.record.discount_offered}</div>
                  <div>Prior Purchases: {detail.record.prior_purchases}</div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
