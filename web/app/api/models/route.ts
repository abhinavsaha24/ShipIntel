import { NextResponse } from "next/server";
import { readPublicJson } from "@/lib/data-loader";

export async function GET() {
  const metrics = readPublicJson<Record<string, unknown>>("data/metrics.json");
  const metadata = readPublicJson<Record<string, unknown>>("models/model_metadata.json");
  const featureImportance = readPublicJson<Record<string, unknown>>("data/feature_importance.json");
  return NextResponse.json({ metrics, metadata, featureImportance });
}
