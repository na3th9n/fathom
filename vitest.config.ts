import { defineConfig } from "vitest/config";

// Unit tests only. The Playwright specs in tests/browser run with `npm run test:browser`.
export default defineConfig({ test: { include: ["tests/*.test.ts"] } });
