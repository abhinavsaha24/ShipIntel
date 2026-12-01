export type WarehouseBlock = "A" | "B" | "C" | "D" | "F";
export type ShipmentMode = "Ship" | "Flight" | "Road";
export type ProductImportance = "low" | "medium" | "high";
export type RiskBand = "Low Risk" | "Moderate Risk" | "High Risk";

export interface PredictionInput {
  warehouse_block: WarehouseBlock;
  mode_of_shipment: ShipmentMode;
  cost_of_the_product: number;
  prior_purchases: number;
  product_importance: ProductImportance;
  discount_offered: number;
  weight_in_gms: number;
}

export interface PredictionResult {
  predicted_class: 0 | 1;
  predicted_label: "On-Time Delivery" | "Delayed Delivery";
  probability_delayed: number;
  probability_on_time: number;
  risk_band: RiskBand;
  model_name: string;
  model_version: string;
  engineered_features: {
    discount_to_cost_ratio: number;
    cost_per_kg: number;
    weight_category: string;
    cost_category: string;
    prior_purchase_category: string;
    warehouse_mode: string;
  };
  local_sensitivity: Array<{
    feature: string;
    scenario: string;
    delta_delay_probability: number;
  }>;
  recommendations: string[];
}

export interface ShipmentRecord {
  id: number;
  warehouse_block: string;
  mode_of_shipment: string;
  customer_care_calls: number;
  customer_rating: number;
  cost_of_the_product: number;
  prior_purchases: number;
  product_importance: string;
  gender: string;
  discount_offered: number;
  weight_in_gms: number;
  reached_on_time: 0 | 1;
}
