import { defineConfig } from "vitest/config";

// Some tests try thousands of universes. That takes up to 20 seconds on a fast computer, and several times as long on a slow or busy
// one. Whoever builds the page there runs them too. So this limit is only for a test that never ends.
export default defineConfig({ test: { include: ["src/**/*.test.{ts,tsx}", "propose/**/*.test.ts"], testTimeout: 600_000 } });
