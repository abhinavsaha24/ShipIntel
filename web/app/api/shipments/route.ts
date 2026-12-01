import { NextRequest, NextResponse } from "next/server";
import { loadCleanedShipments } from "@/lib/data-loader";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const q = (searchParams.get("q") || "").trim();
  const warehouse = searchParams.get("warehouse") || "ALL";
  const mode = searchParams.get("mode") || "ALL";
  const outcome = searchParams.get("outcome") || "ALL";
  const sortBy = searchParams.get("sortBy") || "id";
  const sortOrder = searchParams.get("sortOrder") === "desc" ? "desc" : "asc";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(5, Number(searchParams.get("pageSize") || 20)));

  let rows = loadCleanedShipments();

  if (q) {
    rows = rows.filter((r) => String(r.id).includes(q));
  }
  if (warehouse !== "ALL") {
    rows = rows.filter((r) => r.warehouse_block === warehouse);
  }
  if (mode !== "ALL") {
    rows = rows.filter((r) => r.mode_of_shipment === mode);
  }
  if (outcome === "0" || outcome === "1") {
    rows = rows.filter((r) => r.reached_on_time === Number(outcome));
  }

  const allowedSorts = new Set([
    "id",
    "cost_of_the_product",
    "weight_in_gms",
    "discount_offered",
    "prior_purchases",
  ]);
  const key = allowedSorts.has(sortBy) ? sortBy : "id";

  rows = [...rows].sort((a, b) => {
    const av = a[key as keyof typeof a] as number;
    const bv = b[key as keyof typeof b] as number;
    return sortOrder === "asc" ? av - bv : bv - av;
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return NextResponse.json({
    page: safePage,
    pageSize,
    total,
    totalPages,
    records: rows.slice(start, start + pageSize),
  });
}
