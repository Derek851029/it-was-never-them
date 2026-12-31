import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

const baseURL = "http://127.0.0.1:5192";
export default defineConfig({
  ...config,
  testDir: "integration",
  use: { ...config.use, baseURL },
  webServer: {
    command: "pnpm dev --mode supabase --port 5192 --strictPort",
    url: baseURL,
    reuseExistingServer: false,
  },
});
