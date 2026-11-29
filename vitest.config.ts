import { defineConfig } from "vitest/config";
import { availableParallelism } from "os";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    // vitest runs one worker fewer than the machine has cores (3 on CI's 4), which leaves one core idle through a suite that is all
    // worker. On CI every core is a worker.
    maxWorkers: process.env.CI ? availableParallelism() : undefined,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
