import { NextResponse } from "next/server";
import { readPublicJson } from "@/lib/data-loader";

export async function GET() {
  const analytics = readPublicJson<Record<string, unknown>>("data/analytics_summary.json");
  const metadata = readPublicJson<Record<string, unknown>>("models/model_metadata.json");
  const metrics = readPublicJson<Record<string, unknown>>("data/metrics.json");
  const featureImportance = readPublicJson<Record<string, unknown>>("data/feature_importance.json");
  const preprocessing = readPublicJson<Record<string, unknown>>("data/preprocessing_report.json");

  return NextResponse.json({
    analytics,
    metadata,
    metrics,
    featureImportance,
    preprocessing,
  });
}
