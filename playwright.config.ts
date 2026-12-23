import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.PW_PORT ?? 5299);   // not Vite's 5173, so a running `npm run dev` is left alone

export default defineConfig({
  testDir: "tests/browser",
  // Generous: with software WebGL on a busy machine, a game delay of a second can take several.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  workers: 1,   // software WebGL is slow; parallel pages make the timing tests unreliable
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    // CI has no GPU: draw MapLibre's WebGL in software, the same way everywhere.
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
    trace: "retain-on-failure",
  },
  // The dev server, not a build: the tests drive the game through window.__fathom, which only exists in dev.
  webServer: { command: `npx vite --port ${PORT} --strictPort`, url: `http://localhost:${PORT}`, reuseExistingServer: false },
});
