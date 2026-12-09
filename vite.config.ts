import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Framework code changes far less often than the dashboard, so it gets its own long-cached chunks.
// Only libraries the first screen always loads are grouped; route-only libraries keep automatic splitting.
const vendorChunks = [
  { name: "react-vendor", test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/ },
  {
    name: "data-vendor",
    test: /[\\/]node_modules[\\/](@reduxjs|redux|redux-persist|react-redux|reselect|immer|use-sync-external-store|@tanstack|i18next|react-i18next|i18next-resources-to-backend)[\\/]/,
  },
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5174,
    strictPort: true,
  },
  preview: {
    port: 4174,
    strictPort: true,
  },
  build: {
    sourcemap: true,
    target: "es2022",
    rolldownOptions: {
      output: { codeSplitting: { groups: vendorChunks } },
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/support/setup.ts"],
    // Keep DOM-heavy form tests stable on development machines running Docker.
    maxWorkers: 2,
    testTimeout: 15000,
    coverage: {
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/shared/services/generated/**"],
    },
  },
});
