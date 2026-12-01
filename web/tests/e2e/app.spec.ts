import { expect, test } from "@playwright/test";

test.describe("ShipIntel End-to-End Browser & API Verification", () => {
  test("verifies all 9 backend endpoints including invalid inputs and boundary values", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const healthJson = await health.json();
    expect(healthJson.status).toBe("ok");
    expect(healthJson.model_name).toBe("Gradient Boosting");

    for (const ep of ["/api/overview", "/api/analytics", "/api/models", "/api/dataset?stage=raw"]) {
      const r = await request.get(ep);
      expect(r.status()).toBe(200);
    }

    const shipList = await request.get("/api/shipments?warehouse=F&mode=Ship&page=1&pageSize=10");
    expect(shipList.status()).toBe(200);
    const shipListJson = await shipList.json();
    expect(shipListJson.records.length).toBe(10);

    const shipOne = await request.get("/api/shipments/1");
    expect(shipOne.status()).toBe(200);
    const shipMissing = await request.get("/api/shipments/999999");
    expect(shipMissing.status()).toBe(404);
    const shipBad = await request.get("/api/shipments/abc");
    expect(shipBad.status()).toBe(400);

    // Valid boundary prediction (min/max)
    const predMin = await request.post("/api/predict", {
      data: {
        warehouse_block: "A",
        mode_of_shipment: "Flight",
        cost_of_the_product: 1,
        prior_purchases: 0,
        product_importance: "low",
        discount_offered: 0,
        weight_in_gms: 1,
      },
    });
    expect(predMin.status()).toBe(200);

    const predMax = await request.post("/api/predict", {
      data: {
        warehouse_block: "F",
        mode_of_shipment: "Road",
        cost_of_the_product: 10000,
        prior_purchases: 100,
        product_importance: "high",
        discount_offered: 100,
        weight_in_gms: 100000,
      },
    });
    expect(predMax.status()).toBe(200);

    // Invalid prediction (400)
    const predInvalid = await request.post("/api/predict", {
      data: {
        warehouse_block: "Z",
        mode_of_shipment: "Ship",
        cost_of_the_product: -10,
        prior_purchases: 2,
        product_importance: "medium",
        discount_offered: 5,
        weight_in_gms: 1000,
      },
    });
    expect(predInvalid.status()).toBe(400);

    // Compare endpoint
    const cmp = await request.post("/api/compare", {
      data: {
        baseline: {
          warehouse_block: "F",
          mode_of_shipment: "Ship",
          cost_of_the_product: 210,
          prior_purchases: 3,
          product_importance: "medium",
          discount_offered: 5,
          weight_in_gms: 4200,
        },
        modified: {
          warehouse_block: "F",
          mode_of_shipment: "Flight",
          cost_of_the_product: 210,
          prior_purchases: 3,
          product_importance: "medium",
          discount_offered: 20,
          weight_in_gms: 4200,
        },
      },
    });
    expect(cmp.status()).toBe(200);
    const cmpJson = await cmp.json();
    expect(typeof cmpJson.delta_delay_probability).toBe("number");
  });

  test("navigates all pages, tests interactive controls, and checks mobile responsiveness", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Overview
    await page.goto("/");
    await expect(page.getByText("10,999", { exact: true })).toBeVisible();

    // 2. Predict & What-If
    await page.goto("/predict");
    await page.getByRole("button", { name: "Predict Delivery" }).click();
    await expect(page.getByText(/On-Time Probability/)).toBeVisible();
    await page.getByRole("button", { name: "Compare Scenario" }).click();
    await expect(page.getByText(/Net Change/)).toBeVisible();

    // 3. Shipments Explorer + Modal
    await page.goto("/shipments");
    await expect(page.getByRole("cell", { name: "#1", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Predict & Compare" }).first().click();
    await expect(page.getByText(/Actual vs Model/)).toBeVisible();

    // 4. Analytics
    await page.goto("/analytics");
    await expect(page.getByText(/Historical Logistics Analytics/)).toBeVisible();

    // 5. Dataset Tabs (Raw, Cleaned, Engineered)
    await page.goto("/dataset");
    await page.getByRole("button", { name: "Raw Schema (Train.csv)" }).click();
    await expect(page.getByRole("columnheader", { name: "Reached.on.Time_Y.N" })).toBeVisible();
    await page.getByRole("button", { name: "Feature-Engineered Pre-Dispatch View" }).click();
    await expect(page.getByRole("columnheader", { name: "discount_to_cost_ratio" })).toBeVisible();

    // 6. Pipeline, Models, About
    for (const route of ["/pipeline", "/models", "/about"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
    }

    // 7. Mobile responsiveness check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("button", { name: "Close navigation menu" })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
