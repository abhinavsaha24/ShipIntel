import { z } from "zod";
import { inrToModelUnits, REFERENCE_USD_TO_INR } from "./currency";

const BasePredictionFields = {
  warehouse_block: z.enum(["A", "B", "C", "D", "F"]),
  mode_of_shipment: z.enum(["Ship", "Flight", "Road"]),
  cost_of_the_product: z.coerce.number().min(1).max(10000).optional(),
  cost_inr: z.coerce
    .number()
    .min(REFERENCE_USD_TO_INR)
    .max(10000 * REFERENCE_USD_TO_INR)
    .optional(),
  prior_purchases: z.coerce.number().int().min(0).max(100),
  product_importance: z.enum(["low", "medium", "high"]),
  discount_offered: z.coerce.number().min(0).max(100),
  weight_in_gms: z.coerce.number().min(1).max(100000),
};

export const PredictionInputSchema = z
  .object(BasePredictionFields)
  .refine(
    (d) => d.cost_of_the_product !== undefined || d.cost_inr !== undefined,
    { message: "Either cost_inr or cost_of_the_product is required." }
  )
  .transform((d) => ({
    warehouse_block: d.warehouse_block,
    mode_of_shipment: d.mode_of_shipment,
    cost_of_the_product:
      d.cost_of_the_product !== undefined
        ? d.cost_of_the_product
        : inrToModelUnits(d.cost_inr as number),
    prior_purchases: d.prior_purchases,
    product_importance: d.product_importance,
    discount_offered: d.discount_offered,
    weight_in_gms: d.weight_in_gms,
  }));

export const CompareRequestSchema = z.object({
  baseline: PredictionInputSchema,
  modified: PredictionInputSchema,
});
