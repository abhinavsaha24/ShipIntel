"use client";

import React, { useEffect, useState } from "react";

interface DatasetResponse {
  stage: string;
  page: number;
  total: number;
  totalPages: number;
  records: Array<Record<string, string | number>>;
  preprocessing: {
    dataset_sha256: string;
    original_row_count: number;
    final_row_count: number;
    original_column_count: number;
    final_column_count: number;
    missing_values_total_before: number;
    missing_values_total_after: number;
    duplicates_identified: number;
    cleaning_decisions: string[];
  };
  featureDocumentation: {
    raw_approved_features: string[];
    engineered_features: string[];
    encoded_feature_count: number;
    excluded_features: Record<string, string>;
  };
}

export default function DatasetPage() {
  const [stage, setStage] = useState<"raw" | "cleaned" | "engineered">("cleaned");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<DatasetResponse | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ stage, page: String(page), pageSize: "12", search });
    fetch(`/api/dataset?${params.toString()}`)
      .then((r) => r.json())
      .then(setData);
  }, [stage, page, search]);

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading dataset lifecycle...</div>;
  }

  const cols = data.records.length > 0 ? Object.keys(data.records[0]) : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rows / Columns (Cleaned)</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {data.preprocessing.final_row_count.toLocaleString()} ×{" "}
            {data.preprocessing.final_column_count}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Missing: {data.preprocessing.missing_values_total_after} · Duplicates:{" "}
            {data.preprocessing.duplicates_identified}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Approved Pre-Dispatch Features</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {data.featureDocumentation.raw_approved_features.length} raw +{" "}
            {data.featureDocumentation.engineered_features.length} engineered
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Encoded matrix dimensions: {data.featureDocumentation.encoded_feature_count}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Raw Dataset SHA-256</div>
          <div className="text-xs font-mono text-slate-700 mt-1 break-all">
            {data.preprocessing.dataset_sha256}
          </div>
        </div>
      </div>

      {/* Stage Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setStage("raw");
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              stage === "raw" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Raw Schema (Train.csv)
          </button>
          <button
            type="button"
            onClick={() => {
              setStage("cleaned");
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              stage === "cleaned" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Cleaned Dataset (12 cols)
          </button>
          <button
            type="button"
            onClick={() => {
              setStage("engineered");
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              stage === "engineered" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Feature-Engineered Pre-Dispatch View
          </button>
        </div>

        <input
          type="text"
          placeholder="Filter by ID, block, or mode..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-56"
        />
      </div>

      {/* Preview Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {cols.map((c) => (
                  <th key={c} className="py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.records.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  {cols.map((c) => (
                    <td key={c} className="py-2 px-3 whitespace-nowrap text-slate-800">
                      {String(row[c])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {data.page} of {data.totalPages} ({data.total.toLocaleString()} rows)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded border border-slate-300 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded border border-slate-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Excluded Features Audit */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">
          Excluded Features &amp; Leakage Prevention Audit
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {Object.entries(data.featureDocumentation.excluded_features).map(([feat, reason]) => (
            <div key={feat} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="font-mono font-semibold text-red-700">{feat}</div>
              <div className="text-slate-600 mt-0.5">{reason}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
