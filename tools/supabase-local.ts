import { execFileSync } from "node:child_process";

// Never point integration tests at a hosted development or production project.
export function localSupabase() {
  const { API_URL, PUBLISHABLE_KEY } = JSON.parse(
    execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }),
  );
  if (API_URL !== "http://127.0.0.1:56421" || !PUBLISHABLE_KEY)
    throw Error("請先啟動本專案的本機 Supabase");
  return {
    VITE_SUPABASE_URL: String(API_URL),
    VITE_SUPABASE_PUBLISHABLE_KEY: String(PUBLISHABLE_KEY),
  };
}
