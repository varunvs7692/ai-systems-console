import { defineConfig } from "@playwright/test";

declare const process: { env: Record<string, string | undefined>; platform: string };

const rawCI = process.env.CI?.trim().toLowerCase();
const isCI = Boolean(rawCI && rawCI !== "false" && rawCI !== "0");
const rawChannel = process.env.PLAYWRIGHT_CHANNEL?.trim();
const browserChannel =
  process.env.PLAYWRIGHT_CHANNEL !== undefined
    ? rawChannel || undefined
    : !isCI && process.platform === "win32"
      ? "msedge"
      : undefined;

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
