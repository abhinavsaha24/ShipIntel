import { NextRequest, NextResponse } from "next/server";
import { runPrediction } from "@/lib/ml-inference";
import { CompareRequestSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CompareRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const baseline = runPrediction(parsed.data.baseline);
    const modified = runPrediction(parsed.data.modified);
    const delta_delay_probability = Number(
      (modified.probability_delayed - baseline.probability_delayed).toFixed(6)
    );

    return NextResponse.json({
      baseline,
      modified,
      delta_delay_probability,
    });
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
}
