import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { devApi } from "./scripts/dev-api";

export default defineConfig({
  plugins: [react(), devApi()],
  test: { include: ["test/**/*.test.ts"], environment: "node" },
});
