import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  ShieldAlert,
} from "lucide-react";
import { readPublicJson } from "@/lib/data-loader";
import { formatIndianNumber, formatModelCostAsINR } from "@/lib/currency";
import { SimpleBarChart } from "@/components/charts/SvgCharts";

export const dynamic = "force-static";

interface AnalyticsSummary {
  total_shipments: number;
  on_time_count: number;
  delayed_count: number;
  on_time_rate: number;
  delayed_rate: number;
  warehouse_performance: Array<{ warehouse: string; total: number; delay_rate: number }>;
  mode_performance: Array<{ mode: string; total: number; delay_rate: number }>;
  numeric_summary: {
    cost_of_the_product: { min: number; median: number; mean: number; max: number };
    weight_in_gms: { min: number; median: number; mean: number; max: number };
    discount_offered: { min: number; median: number; mean: number; max: number };
  };
}

export default function OverviewPage() {
  const analytics = readPublicJson<AnalyticsSummary>("data/analytics_summary.json");
  const avgCostInr = formatModelCostAsINR(analytics.numeric_summary.cost_of_the_product.mean);

  return (
    <div className="space-y-6">
      {/* Executive Summary Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Logistics Operations Overview
          </div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Delivery Risk &amp; Historical Fulfillment Intelligence
          </h2>
          <p className="text-sm text-slate-600">
            Assess pre-dispatch delay risk for upcoming orders and analyze historical fulfillment
            patterns across {formatIndianNumber(analytics.total_shipments)} recorded shipments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            href="/predict"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Predict Delivery <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/analytics"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            View Analytics
          </Link>
        </div>
      </div>

      {/* Historical Dataset KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>HISTORICAL SHIPMENTS</span>
            <Package className="h-4 w-4 text-blue-600" />
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-2">
            {formatIndianNumber(analytics.total_shipments)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Recorded benchmark orders</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>HISTORICAL ON-TIME RATE</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-semibold text-emerald-700 mt-2">
            {(analytics.on_time_rate * 100).toFixed(2)}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatIndianNumber(analytics.on_time_count)} on-time deliveries
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>HISTORICAL DELAY RATE</span>
            <Clock className="h-4 w-4 text-red-600" />
          </div>
          <div className="text-2xl font-semibold text-red-700 mt-2">
            {(analytics.delayed_rate * 100).toFixed(2)}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatIndianNumber(analytics.delayed_count)} delayed deliveries
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>AVG. PRODUCT VALUE</span>
            <IndianRupee className="h-4 w-4 text-teal-600" />
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-2">{avgCostInr}</div>
          <div className="text-xs text-slate-500 mt-1">
            Reference rate: 1 unit = ₹84 INR
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Historical Delivery Outcome Breakdown
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Share of on-time vs. delayed deliveries across all historical records
          </p>
          <SimpleBarChart
            data={[
              {
                label: "On-Time",
                value: analytics.on_time_rate * 100,
                sublabel: `${formatIndianNumber(analytics.on_time_count)} shipments`,
                color: "#16A34A",
              },
              {
                label: "Delayed",
                value: analytics.delayed_rate * 100,
                sublabel: `${formatIndianNumber(analytics.delayed_count)} shipments`,
                color: "#DC2626",
              },
            ]}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Warehouse Block Delay Rates
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Historical delay percentage by fulfillment warehouse block (A–F)
          </p>
          <SimpleBarChart
            data={analytics.warehouse_performance.map((w) => ({
              label: `Block ${w.warehouse}`,
              value: w.delay_rate * 100,
              sublabel: `${formatIndianNumber(w.total)} orders`,
              color: "#0F172A",
            }))}
          />
        </div>
      </div>

      {/* Charts Row 2 & Risk Patterns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Shipment Mode Performance
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Historical delay rate across Sea, Air, and Road transport modes
          </p>
          <SimpleBarChart
            data={analytics.mode_performance.map((m) => ({
              label: m.mode,
              value: m.delay_rate * 100,
              sublabel: `${formatIndianNumber(m.total)} shipments`,
              color: "#0D9488",
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Key Historical Risk Patterns
              </h3>
            </div>
            <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
              <li>
                <strong>High-discount sensitivity:</strong> Historical orders with discounts above
                10% (2,647 records) experienced a 100% historical delay rate in this benchmark.
              </li>
              <li>
                <strong>Consistent mode exposure:</strong> Ship, Flight, and Road modes show similar
                historical delay rates (58.8%–60.2%), indicating carrier mode alone does not
                eliminate delay risk.
              </li>
              <li>
                <strong>Weight &amp; value regimes:</strong> Lighter-to-midweight parcels and
                promotional orders show elevated historical delay concentration.
              </li>
            </ul>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Statistics above reflect historical records, not individual predictions.
            </span>
            <Link
              href="/shipments"
              className="font-medium text-blue-600 hover:underline whitespace-nowrap"
            >
              Explore Shipment Records →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
