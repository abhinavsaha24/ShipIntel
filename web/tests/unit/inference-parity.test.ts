import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { formatINR, inrToModelUnits, modelUnitsToInr } from "@/lib/currency";
import { runPrediction } from "@/lib/ml-inference";
import { PredictionInputSchema } from "@/lib/validation";
import type { ProductImportance, ShipmentMode, WarehouseBlock } from "@/types/shipintel";

describe("ShipIntel TypeScript ML Inference, Currency & Parity", () => {
  it("formats INR cleanly and preserves model inference across INR conversion", () => {
    expect(formatINR(125000)).toBe("₹1,25,000");
    const inr = modelUnitsToInr(210);
    expect(inr).toBe(17640);
    expect(inrToModelUnits(inr)).toBe(210);

    const parsedUsd = PredictionInputSchema.parse({
      warehouse_block: "F",
      mode_of_shipment: "Ship",
      cost_of_the_product: 210,
      prior_purchases: 3,
      product_importance: "medium",
      discount_offered: 5,
      weight_in_gms: 4200,
    });
    const parsedInr = PredictionInputSchema.parse({
      warehouse_block: "F",
      mode_of_shipment: "Ship",
      cost_inr: 17640,
      prior_purchases: 3,
      product_importance: "medium",
      discount_offered: 5,
      weight_in_gms: 4200,
    });

    const r1 = runPrediction(parsedUsd);
    const r2 = runPrediction(parsedInr);
    expect(r1.predicted_class).toBe(r2.predicted_class);
    expect(r1.probability_delayed).toBe(r2.probability_delayed);
  });

  it("matches Python test_predictions.csv across all 1,650 held-out test records", () => {
    const csvPath = path.resolve(process.cwd(), "..", "reports", "test_predictions.csv");
    const lines = fs.readFileSync(csvPath, "utf-8").trim().split(/\r?\n/);
    let classMatches = 0;
    let maxProbDiff = 0;
    const total = lines.length - 1;

    for (let i = 1; i < lines.length; i++) {
      const p = lines[i].split(",");
      const res = runPrediction({
        warehouse_block: p[1] as WarehouseBlock,
        mode_of_shipment: p[2] as ShipmentMode,
        cost_of_the_product: Number(p[3]),
        prior_purchases: Number(p[4]),
        product_importance: p[5] as ProductImportance,
        discount_offered: Number(p[6]),
        weight_in_gms: Number(p[7]),
      });

      const pyClass = Number(p[10]);
      const pyProb = Number(p[11]);
      if (res.predicted_class === pyClass) classMatches++;
      const diff = Math.abs(res.probability_delayed - pyProb);
      if (diff > maxProbDiff) maxProbDiff = diff;
    }

    expect(total).toBe(1650);
    expect(classMatches).toBe(1650);
    expect(maxProbDiff).toBeLessThan(1e-4);
  });
});
