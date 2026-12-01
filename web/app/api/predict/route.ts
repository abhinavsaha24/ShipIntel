import { NextRequest, NextResponse } from "next/server";
import { runPrediction } from "@/lib/ml-inference";
import { PredictionInputSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = PredictionInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const result = runPrediction(parsed.data);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
}
