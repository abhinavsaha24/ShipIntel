import { z } from "zod";

export const PredictionInputSchema = z.object({
  warehouse_block: z.enum(["A", "B", "C", "D", "F"]),
  mode_of_shipment: z.enum(["Ship", "Flight", "Road"]),
  cost_of_the_product: z.coerce.number().min(1).max(10000),
  prior_purchases: z.coerce.number().int().min(0).max(100),
  product_importance: z.enum(["low", "medium", "high"]),
  discount_offered: z.coerce.number().min(0).max(100),
  weight_in_gms: z.coerce.number().min(1).max(100000),
});

export const CompareRequestSchema = z.object({
  baseline: PredictionInputSchema,
  modified: PredictionInputSchema,
});
