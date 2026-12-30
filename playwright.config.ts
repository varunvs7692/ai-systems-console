import { defineConfig } from "@playwright/test";

declare const process: { env: Record<string, string | undefined>; platform: string };

const isCI = Boolean(process.env.CI);
const browserChannel =
  process.env.PLAYWRIGHT_CHANNEL || (!isCI && process.platform === "win32" ? "msedge" : undefined);

export default defineConfig({
  testDir: "./tests",
  timeout: 45_000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
    ...(browserChannel ? { channel: browserChannel } : {}),
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 3000 --strictPort",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !isCI,
    timeout: 30_000,
  },
  reporter: "line",
});
