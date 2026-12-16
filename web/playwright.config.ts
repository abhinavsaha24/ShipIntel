import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- -p 3000",
    port: 3000,
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
