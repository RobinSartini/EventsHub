import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    env: { STRIPE_SECRET_KEY: "sk_test_vitest", STRIPE_PUBLISHABLE_KEY: "pk_test_vitest" },
  },
});
