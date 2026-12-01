import { expect, test } from "@playwright/test";

test.describe("ShipIntel End-to-End Browser Verification", () => {
  test("navigates all pages without console errors and captures screenshots", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Overview
    await page.goto("/");
    await expect(page.getByText("10,999", { exact: true })).toBeVisible();
    await page.screenshot({ path: "../reports/figures/web_overview.png", fullPage: false });

    // 2. Predict & What-If
    await page.goto("/predict");
    await page.getByRole("button", { name: "Predict Delivery" }).click();
    await expect(page.getByText(/On-Time Probability/)).toBeVisible();
    await page.screenshot({ path: "../reports/figures/web_predict.png", fullPage: false });

    // 3. Shipments Explorer
    await page.goto("/shipments");
    await expect(page.getByRole("cell", { name: "#1", exact: true })).toBeVisible();
    await page.screenshot({ path: "../reports/figures/web_shipments.png", fullPage: false });

    // 4. Analytics
    await page.goto("/analytics");
    await expect(page.getByText(/Historical Logistics Analytics/)).toBeVisible();
    await page.screenshot({ path: "../reports/figures/web_analytics.png", fullPage: false });

    // 5. Dataset, Pipeline, Models, About
    for (const route of ["/dataset", "/pipeline", "/models", "/about"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
    }
    await page.goto("/models");
    await page.screenshot({ path: "../reports/figures/web_models.png", fullPage: false });

    // 6. Mobile responsiveness check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
