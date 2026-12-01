import { NextResponse } from "next/server";
import { loadExportedModel } from "@/lib/ml-inference";

export async function GET() {
  try {
    const model = loadExportedModel();
    return NextResponse.json({
      status: "ok",
      service: "ShipIntel API",
      model_name: model.model_name,
      model_version: model.model_version,
      runtime: "vercel-serverless-typescript",
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", message: err instanceof Error ? err.message : "Model load failed" },
      { status: 500 }
    );
  }
}
