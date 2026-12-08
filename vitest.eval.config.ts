import { defineConfig } from "vitest/config";
import path from "node:path";

/** `npm run eval:report`: the evaluation harness, which writes docs/evidence.md (P4.2). */
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["tests/eval/**/*.eval.ts"],
    environment: "node",
  },
});
