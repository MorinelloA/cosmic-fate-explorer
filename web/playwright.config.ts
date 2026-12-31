import { defineConfig, devices } from "@playwright/test";

const port = 4173;

/** Looks at the built page, `dist`, in real browsers. */
export default defineConfig({
  testDir: "browser",
  forbidOnly: true,
  fullyParallel: true,
  // On a busy computer, a browser can take a while to start.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  webServer: { command: `npx vite preview --port ${port} --strictPort`, port },
});
