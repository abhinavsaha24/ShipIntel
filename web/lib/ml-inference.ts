import fs from "fs";
import path from "path";
import type { PredictionInput, PredictionResult, RiskBand } from "@/types/shipintel";

interface TreeNodeModel {
  children_left: number[];
  children_right: number[];
  feature: number[];
  threshold: number[];
  value: number[];
}

interface ExportedModel {
  model_name: string;
  model_version: string;
  prediction_threshold: number;
  risk_bands: { low_max: number; moderate_max: number };
  model_type: "gradient_boosting" | "random_forest" | "logistic_regression";
  preprocessor: {
    numerical_features: string[];
    scaler_mean: number[];
    scaler_scale: number[];
    categorical_features: string[];
    ohe_categories: string[][];
    encoded_feature_names: string[];
  };
  model_params: {
    init_raw?: number;
    learning_rate?: number;
    trees?: TreeNodeModel[];
    coef?: number[];
    intercept?: number;
  };
}

let cachedModel: ExportedModel | null = null;

export function loadExportedModel(): ExportedModel {
  if (cachedModel) return cachedModel;
  const modelPath = path.join(process.cwd(), "public", "models", "model_export.json");
  const raw = fs.readFileSync(modelPath, "utf-8");
  cachedModel = JSON.parse(raw) as ExportedModel;
  return cachedModel;
}

export function engineerFeatures(input: PredictionInput) {
  const discount_to_cost_ratio = Number(
    (input.discount_offered / Math.max(input.cost_of_the_product, 1)).toFixed(6)
  );
  const cost_per_kg = Number(
    (input.cost_of_the_product / Math.max(input.weight_in_gms / 1000, 0.001)).toFixed(6)
  );
  const weight_category =
    input.weight_in_gms < 2000 ? "light" : input.weight_in_gms <= 4500 ? "medium" : "heavy";
  const cost_category =
    input.cost_of_the_product < 170 ? "low" : input.cost_of_the_product <= 245 ? "medium" : "high";
  const prior_purchase_category =
    input.prior_purchases <= 3 ? "repeat_low" : input.prior_purchases <= 5 ? "repeat_mid" : "loyal";
  const warehouse_mode = `${input.warehouse_block}_${input.mode_of_shipment}`;

  return {
    discount_to_cost_ratio,
    cost_per_kg,
    weight_category,
    cost_category,
    prior_purchase_category,
    warehouse_mode,
  };
}

function encodeInput(input: PredictionInput, model: ExportedModel) {
  const eng = engineerFeatures(input);
  const numMap: Record<string, number> = {
    cost_of_the_product: input.cost_of_the_product,
    prior_purchases: input.prior_purchases,
    discount_offered: input.discount_offered,
    weight_in_gms: input.weight_in_gms,
    discount_to_cost_ratio: eng.discount_to_cost_ratio,
    cost_per_kg: eng.cost_per_kg,
  };
  const catMap: Record<string, string> = {
    warehouse_block: input.warehouse_block,
    mode_of_shipment: input.mode_of_shipment,
    product_importance: input.product_importance,
    weight_category: eng.weight_category,
    cost_category: eng.cost_category,
    prior_purchase_category: eng.prior_purchase_category,
    warehouse_mode: eng.warehouse_mode,
  };

  const { scaler_mean, scaler_scale, numerical_features, categorical_features, ohe_categories } =
    model.preprocessor;

  const vec: number[] = [];
  for (let i = 0; i < numerical_features.length; i++) {
    const val = numMap[numerical_features[i]] ?? 0;
    vec.push((val - scaler_mean[i]) / scaler_scale[i]);
  }
  for (let i = 0; i < categorical_features.length; i++) {
    const val = catMap[categorical_features[i]] ?? "";
    const cats = ohe_categories[i];
    for (const c of cats) {
      vec.push(c === val ? 1 : 0);
    }
  }
  return { vec, eng };
}

function evalTree(tree: TreeNodeModel, x: number[]): number {
  let node = 0;
  const { children_left, children_right, feature, threshold, value } = tree;
  while (children_left[node] !== -1) {
    node = x[feature[node]] <= threshold[node] ? children_left[node] : children_right[node];
  }
  return value[node];
}

export function predictProbabilityRaw(input: PredictionInput): {
  probDelayed: number;
  eng: ReturnType<typeof engineerFeatures>;
} {
  const model = loadExportedModel();
  const { vec, eng } = encodeInput(input, model);
  let probDelayed = 0.5;

  if (model.model_type === "gradient_boosting") {
    const initRaw = model.model_params.init_raw ?? 0;
    const lr = model.model_params.learning_rate ?? 0.1;
    const trees = model.model_params.trees ?? [];
    let sum = 0;
    for (const t of trees) {
      sum += evalTree(t, vec);
    }
    const raw = initRaw + lr * sum;
    probDelayed = 1 / (1 + Math.exp(-raw));
  } else if (model.model_type === "random_forest") {
    const trees = model.model_params.trees ?? [];
    let sum = 0;
    for (const t of trees) {
      sum += evalTree(t, vec);
    }
    probDelayed = trees.length > 0 ? sum / trees.length : 0.5;
  } else if (model.model_type === "logistic_regression") {
    const coef = model.model_params.coef ?? [];
    const intercept = model.model_params.intercept ?? 0;
    let raw = intercept;
    for (let i = 0; i < coef.length; i++) {
      raw += coef[i] * vec[i];
    }
    probDelayed = 1 / (1 + Math.exp(-raw));
  }

  return { probDelayed, eng };
}

export function getRiskBand(probDelayed: number, lowMax = 0.35, modMax = 0.65): RiskBand {
  if (probDelayed < lowMax) return "Low Risk";
  if (probDelayed <= modMax) return "Moderate Risk";
  return "High Risk";
}

export function runPrediction(input: PredictionInput): PredictionResult {
  const model = loadExportedModel();
  const { probDelayed, eng } = predictProbabilityRaw(input);
  const probOnTime = 1 - probDelayed;
  const threshold = model.prediction_threshold ?? 0.5;
  const predClass: 0 | 1 = probDelayed >= threshold ? 1 : 0;
  const riskBand = getRiskBand(
    probDelayed,
    model.risk_bands.low_max,
    model.risk_bands.moderate_max
  );

  // Genuine model-based local sensitivity comparisons (perturbing one input at a time)
  const sensitivityScenarios: Array<{
    feature: string;
    scenario: string;
    alt: PredictionInput;
  }> = [
    {
      feature: "discount_offered",
      scenario: input.discount_offered > 10 ? "If discount <= 5%" : "If discount = 15%",
      alt: { ...input, discount_offered: input.discount_offered > 10 ? 5 : 15 },
    },
    {
      feature: "mode_of_shipment",
      scenario: input.mode_of_shipment === "Flight" ? "If mode = Ship" : "If mode = Flight",
      alt: { ...input, mode_of_shipment: input.mode_of_shipment === "Flight" ? "Ship" : "Flight" },
    },
    {
      feature: "weight_in_gms",
      scenario: input.weight_in_gms > 3000 ? "If weight = 2,000g" : "If weight = 5,000g",
      alt: { ...input, weight_in_gms: input.weight_in_gms > 3000 ? 2000 : 5000 },
    },
  ];

  const local_sensitivity = sensitivityScenarios.map((s) => {
    const altProb = predictProbabilityRaw(s.alt).probDelayed;
    return {
      feature: s.feature,
      scenario: s.scenario,
      delta_delay_probability: Number((altProb - probDelayed).toFixed(4)),
    };
  });

  const recommendations: string[] = [];
  if (input.discount_offered > 10) {
    recommendations.push(
      "High-discount tier (>10) strongly correlates with historical delays in this dataset; flag order for proactive dispatch buffer."
    );
  }
  if (riskBand === "High Risk") {
    recommendations.push(
      "Prioritize early carrier handoff and send proactive customer delivery expectation notice."
    );
  } else if (riskBand === "Moderate Risk") {
    recommendations.push(
      "Monitor warehouse staging SLA; consider upgrading from standard sea/road queue if SLA-critical."
    );
  } else {
    recommendations.push(
      "Standard dispatch workflow is appropriate; estimated delay risk is within the low-risk band."
    );
  }

  return {
    predicted_class: predClass,
    predicted_label: predClass === 1 ? "Delayed Delivery" : "On-Time Delivery",
    probability_delayed: Number(probDelayed.toFixed(6)),
    probability_on_time: Number(probOnTime.toFixed(6)),
    risk_band: riskBand,
    model_name: model.model_name,
    model_version: model.model_version,
    engineered_features: eng,
    local_sensitivity,
    recommendations,
  };
}
