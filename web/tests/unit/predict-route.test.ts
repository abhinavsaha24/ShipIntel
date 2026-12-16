import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/predict/route";
import { runPrediction } from "@/lib/ml-inference";

vi.mock("@/lib/ml-inference", () => ({ runPrediction: vi.fn() }));

const predict = vi.mocked(runPrediction);
const validInput = {
  warehouse_block: "F",
  mode_of_shipment: "Ship",
  cost_inr: 17640,
  prior_purchases: 3,
  product_importance: "medium",
  discount_offered: 5,
  weight_in_gms: 4200,
};

function request(body: string) {
  return new NextRequest("http://localhost/api/predict", {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/predict", () => {
  beforeEach(() => {
    predict.mockReset();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 for unreadable JSON without invoking inference", async () => {
    const response = await POST(request("{"));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid JSON request body" });
    expect(predict).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid input without invoking inference", async () => {
    const response = await POST(request(JSON.stringify({ ...validInput, cost_inr: -10 })));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Validation failed");
    expect(predict).not.toHaveBeenCalled();
  });

  it("returns 500 when a valid request reaches inference but prediction fails", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    predict.mockImplementation(() => {
      throw new Error("internal model load failure");
    });
    const response = await POST(request(JSON.stringify(validInput)));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Unable to generate prediction" });
    expect(predict).toHaveBeenCalledWith(
      expect.objectContaining({ cost_of_the_product: 210 })
    );
    expect(logger).toHaveBeenCalledOnce();
  });
});
