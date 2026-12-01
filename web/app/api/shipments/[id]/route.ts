import { NextRequest, NextResponse } from "next/server";
import { loadCleanedShipments } from "@/lib/data-loader";
import { runPrediction } from "@/lib/ml-inference";
import type { ProductImportance, ShipmentMode, WarehouseBlock } from "@/types/shipintel";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid shipment ID" }, { status: 400 });
  }

  const record = loadCleanedShipments().find((r) => r.id === numId);
  if (!record) {
    return NextResponse.json({ error: `Shipment #${numId} not found` }, { status: 404 });
  }

  const prediction = runPrediction({
    warehouse_block: record.warehouse_block as WarehouseBlock,
    mode_of_shipment: record.mode_of_shipment as ShipmentMode,
    cost_of_the_product: record.cost_of_the_product,
    prior_purchases: record.prior_purchases,
    product_importance: record.product_importance as ProductImportance,
    discount_offered: record.discount_offered,
    weight_in_gms: record.weight_in_gms,
  });

  return NextResponse.json({
    record,
    actual_label: record.reached_on_time === 1 ? "Delayed Delivery" : "On-Time Delivery",
    prediction,
    matches_actual: prediction.predicted_class === record.reached_on_time,
  });
}
