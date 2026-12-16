import { NextRequest, NextResponse } from "next/server";
import { runPrediction } from "@/lib/ml-inference";
import { PredictionInputSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = PredictionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    return NextResponse.json(runPrediction(parsed.data));
  } catch {
    console.error("[ShipIntel] Prediction execution failed");
    return NextResponse.json({ error: "Unable to generate prediction" }, { status: 500 });
  }
}
