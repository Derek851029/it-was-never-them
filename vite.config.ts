import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
const modules = Array.from(
  readFileSync("packages/engine/babylon.ts", "utf8").matchAll(
    /["'](@babylonjs\/core\/[^"']+)["']/g,
  ),
  (m) => m[1],
);
export default defineConfig(({ mode }) => ({
  publicDir: "assets/processed",
  cacheDir: "node_modules/.vite-" + mode,
  optimizeDeps: {
    include: [
      ...modules,
      "@babylonjs/havok",
      "@babylonjs/loaders/glTF",
      "zod",
      "lucide-react",
      "zustand",
      "react",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
  },
  build: { target: "es2022", reportCompressedSize: false },
  server: { host: "127.0.0.1" },
}));
