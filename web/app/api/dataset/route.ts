import { NextRequest, NextResponse } from "next/server";
import { loadCleanedShipments, readPublicJson } from "@/lib/data-loader";
import { engineerFeatures } from "@/lib/ml-inference";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const stage = searchParams.get("stage") || "cleaned";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(5, Number(searchParams.get("pageSize") || 20)));
  const search = (searchParams.get("search") || "").trim();

  const preprocessing = readPublicJson<Record<string, unknown>>("data/preprocessing_report.json");
  const featureDoc = readPublicJson<Record<string, unknown>>("data/feature_documentation.json");

  let rows = loadCleanedShipments();
  if (search) {
    rows = rows.filter(
      (r) =>
        String(r.id).includes(search) ||
        r.warehouse_block.toLowerCase().includes(search.toLowerCase()) ||
        r.mode_of_shipment.toLowerCase().includes(search.toLowerCase())
    );
  }

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const slice = rows.slice(start, start + pageSize);

  const records =
    stage === "raw"
      ? slice.map((r) => ({
          ID: r.id,
          Warehouse_block: r.warehouse_block,
          Mode_of_Shipment: r.mode_of_shipment,
          Customer_care_calls: r.customer_care_calls,
          Customer_rating: r.customer_rating,
          Cost_of_the_Product: r.cost_of_the_product,
          Prior_purchases: r.prior_purchases,
          Product_importance: r.product_importance,
          Gender: r.gender,
          Discount_offered: r.discount_offered,
          Weight_in_gms: r.weight_in_gms,
          "Reached.on.Time_Y.N": r.reached_on_time,
        }))
      : stage === "engineered"
      ? slice.map((r) => ({
          id: r.id,
          warehouse_block: r.warehouse_block,
          mode_of_shipment: r.mode_of_shipment,
          cost_of_the_product: r.cost_of_the_product,
          prior_purchases: r.prior_purchases,
          product_importance: r.product_importance,
          discount_offered: r.discount_offered,
          weight_in_gms: r.weight_in_gms,
          ...engineerFeatures({
            warehouse_block: r.warehouse_block as "A" | "B" | "C" | "D" | "F",
            mode_of_shipment: r.mode_of_shipment as "Ship" | "Flight" | "Road",
            cost_of_the_product: r.cost_of_the_product,
            prior_purchases: r.prior_purchases,
            product_importance: r.product_importance as "low" | "medium" | "high",
            discount_offered: r.discount_offered,
            weight_in_gms: r.weight_in_gms,
          }),
          reached_on_time: r.reached_on_time,
        }))
      : slice;

  return NextResponse.json({
    stage,
    page: safePage,
    pageSize,
    total,
    totalPages,
    records,
    preprocessing,
    featureDocumentation: featureDoc,
  });
}
