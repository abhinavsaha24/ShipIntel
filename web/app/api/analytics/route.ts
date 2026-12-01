import { NextResponse } from "next/server";
import { readPublicJson } from "@/lib/data-loader";

export async function GET() {
  const analytics = readPublicJson<Record<string, unknown>>("data/analytics_summary.json");
  return NextResponse.json(analytics);
}
