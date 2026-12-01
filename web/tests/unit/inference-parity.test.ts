import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { runPrediction } from "@/lib/ml-inference";
import { PredictionInputSchema } from "@/lib/validation";
import type { ProductImportance, ShipmentMode, WarehouseBlock } from "@/types/shipintel";

describe("ShipIntel TypeScript ML Inference & Parity", () => {
  it("validates valid and invalid prediction inputs", () => {
    const valid = PredictionInputSchema.safeParse({
      warehouse_block: "F",
      mode_of_shipment: "Ship",
      cost_of_the_product: 210,
      prior_purchases: 3,
      product_importance: "medium",
      discount_offered: 5,
      weight_in_gms: 4200,
    });
    expect(valid.success).toBe(true);

    const invalid = PredictionInputSchema.safeParse({
      warehouse_block: "Z",
      mode_of_shipment: "Rocket",
      cost_of_the_product: -5,
      prior_purchases: 3,
      product_importance: "medium",
      discount_offered: 5,
      weight_in_gms: 4200,
    });
    expect(invalid.success).toBe(false);
  });

  it("matches Python test_predictions.csv across all 1,650 held-out test records", () => {
    const csvPath = path.resolve(process.cwd(), "..", "reports", "test_predictions.csv");
    const lines = fs.readFileSync(csvPath, "utf-8").trim().split(/\r?\n/);
    // Header: id,warehouse_block,mode_of_shipment,cost_of_the_product,prior_purchases,product_importance,discount_offered,weight_in_gms,gender,reached_on_time,predicted_class,delayed_probability,on_time_probability,correct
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
