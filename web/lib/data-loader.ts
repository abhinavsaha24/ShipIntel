import fs from "fs";
import path from "path";
import type { ShipmentRecord } from "@/types/shipintel";

let cachedShipments: ShipmentRecord[] | null = null;

export function readPublicJson<T>(relativePath: string): T {
  const fullPath = path.join(process.cwd(), "public", relativePath);
  return JSON.parse(fs.readFileSync(fullPath, "utf-8")) as T;
}

export function loadCleanedShipments(): ShipmentRecord[] {
  if (cachedShipments) return cachedShipments;
  const csvPath = path.join(process.cwd(), "public", "data", "cleaned_data.csv");
  const content = fs.readFileSync(csvPath, "utf-8").trim();
  const lines = content.split(/\r?\n/);
  const rows: ShipmentRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(",");
    if (parts.length < 12) continue;
    rows.push({
      id: Number(parts[0]),
      warehouse_block: parts[1],
      mode_of_shipment: parts[2],
      customer_care_calls: Number(parts[3]),
      customer_rating: Number(parts[4]),
      cost_of_the_product: Number(parts[5]),
      prior_purchases: Number(parts[6]),
      product_importance: parts[7],
      gender: parts[8],
      discount_offered: Number(parts[9]),
      weight_in_gms: Number(parts[10]),
      reached_on_time: Number(parts[11]) as 0 | 1,
    });
  }
  cachedShipments = rows;
  return rows;
}
