import { expect, test } from "@playwright/test";

test.describe("ShipIntel Product Upgrade E2E & API Verification", () => {
  test("verifies core API routes, INR parity, and bad-request handling", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);

    for (const ep of ["/api/overview", "/api/analytics", "/api/models", "/api/dataset?stage=raw"]) {
      const r = await request.get(ep);
      expect(r.status()).toBe(200);
    }

    const predUsd = await request.post("/api/predict", {
      data: {
        warehouse_block: "F",
        mode_of_shipment: "Ship",
        cost_of_the_product: 210,
        prior_purchases: 3,
        product_importance: "medium",
        discount_offered: 5,
        weight_in_gms: 4200,
      },
    });
    expect(predUsd.status()).toBe(200);
    const predUsdJson = await predUsd.json();

    const predInr = await request.post("/api/predict", {
      data: {
        warehouse_block: "F",
        mode_of_shipment: "Ship",
        cost_inr: 17640,
        prior_purchases: 3,
        product_importance: "medium",
        discount_offered: 5,
        weight_in_gms: 4200,
      },
    });
    expect(predInr.status()).toBe(200);
    const predInrJson = await predInr.json();
    expect(predInrJson.probability_delayed).toBe(predUsdJson.probability_delayed);

    const predInvalid = await request.post("/api/predict", {
      data: { warehouse_block: "Z", cost_inr: -10 },
    });
    expect(predInvalid.status()).toBe(400);
    expect((await predInvalid.json()).error).toBe("Validation failed");

    const malformed = await request.post("/api/predict", {
      headers: { "Content-Type": "application/json" },
      data: Buffer.from("{"),
    });
    expect(malformed.status()).toBe(400);
    expect(await malformed.json()).toEqual({ error: "Invalid JSON request body" });
  });

  test("navigates all 9 pages, verifies INR UI, zero academic wording, and captures screenshots", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Overview
    await page.goto("/");
    await expect(page.getByText("10,999", { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("overview.png") });

    // 2. Predict Delivery + What-If
    await page.goto("/predict");
    await page.getByRole("button", { name: "Analyze Shipment" }).click();
    await expect(page.getByText(/Estimated On-Time Score/)).toBeVisible();
    await page.getByRole("button", { name: "Compare Scenario" }).click();
    await expect(page.getByText(/Modified Risk/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("predict.png") });

    // 3. Shipments Explorer
    await page.goto("/shipments");
    await expect(page.getByRole("cell", { name: "#1", exact: true })).toBeVisible();
    await expect(page.getByText(/₹/).first()).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("shipments.png") });

    // 4. Analytics
    await page.goto("/analytics");
    await expect(page.getByText(/Historical Logistics Analytics/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("analytics.png") });

    // 5. Dataset, Pipeline, Models, About, Docs
    for (const route of ["/dataset", "/pipeline", "/models", "/about", "/docs"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      const bodyText = await page.locator("main").innerText();
      expect(bodyText).not.toMatch(/B\.Tech|Roll Number|Student Name|Faculty Guide|Viva/i);
    }
    await page.goto("/models");
    await page.screenshot({ path: testInfo.outputPath("models.png") });

    // 6. Mobile responsiveness
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("button", { name: "Close navigation menu" })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
