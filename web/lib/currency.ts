/**
 * Centralized INR currency formatting and reference conversion utilities.
 *
 * The underlying Kaggle benchmark dataset (`prachi13/customer-analytics`) stores
 * `Cost_of_the_Product` in abstract/USD-scale units (96–310). To localize the UI
 * to Indian Rupees (INR) without altering trained model feature relationships,
 * thresholds, or Python-to-TypeScript inference parity, we apply a static
 * reference conversion rate (1 model unit = ₹84 INR).
 */

export const REFERENCE_USD_TO_INR = 84;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrCompactFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

export function modelUnitsToInr(modelUnits: number): number {
  return Math.round(modelUnits * REFERENCE_USD_TO_INR);
}

export function inrToModelUnits(inrAmount: number): number {
  return Number((inrAmount / REFERENCE_USD_TO_INR).toFixed(6));
}

export function formatINR(inrAmount: number): string {
  return inrFormatter.format(Math.round(inrAmount));
}

export function formatModelCostAsINR(modelUnits: number): string {
  return formatINR(modelUnitsToInr(modelUnits));
}

export function formatIndianNumber(value: number): string {
  return inrCompactFormatter.format(value);
}
