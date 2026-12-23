import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5191",
    viewport: { width: 1280, height: 800 },
    ...(process.env.TEST_CHROME === "1" ? { channel: "chrome" } : {}),
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "pnpm dev --mode e2e --port 5191 --strictPort",
    url: "http://127.0.0.1:5191",
    reuseExistingServer: true,
  },
});
