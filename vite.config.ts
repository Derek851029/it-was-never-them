import { defineConfig } from "vite";
import { localSupabase } from "./tools/supabase-local";
import { readFileSync } from "node:fs";
const modules = Array.from(
  readFileSync("packages/engine/babylon.ts", "utf8").matchAll(
    /["'](@babylonjs\/core\/[^"']+)["']/g,
  ),
  (m) => m[1],
);
export default defineConfig(({ mode }) => ({
  define:
    mode === "supabase"
      ? Object.fromEntries(
          Object.entries(localSupabase()).map(([name, value]) => [
            "import.meta.env." + name,
            JSON.stringify(value),
          ]),
        )
      : undefined,
  publicDir: "assets/processed",
  cacheDir: "node_modules/.vite-" + mode,
  optimizeDeps: {
    include: [
      ...modules,
      "@babylonjs/havok",
      "@babylonjs/loaders/glTF",
      "@supabase/supabase-js",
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
