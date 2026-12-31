import { defineConfig } from "vitest/config";

// Some tests try hundreds of universes, which takes a while on a busy computer.
export default defineConfig({ test: { include: ["src/**/*.test.{ts,tsx}", "propose/**/*.test.ts"], testTimeout: 60_000 } });
