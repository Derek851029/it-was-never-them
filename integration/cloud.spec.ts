import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { localSupabase } from "../tools/supabase-local";
import { connect } from "../packages/saves/supabase";

const env = localSupabase();
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;

test("Postgres enforces ownership, slot bounds and revision checks", async () => {
  const owner = await connect(url, key)(true);
  if (!owner) throw Error("無法建立匿名測試身分");
  const other = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const guest = await other.auth.signInAnonymously();
  expect(guest.error).toBeNull();
  expect(guest.data.user?.id).not.toBe(owner.owner);
  const pair = {
    revision: crypto.randomUUID(),
    payload: "primary",
    backup: "backup",
  };
  await owner.write(1, null, pair);
  try {
    const table = () => other.from("game_saves");
    expect((await table().select("*").throwOnError()).data).toEqual([]);
    expect(
      (
        await table()
          .delete()
          .eq("user_id", owner.owner)
          .select()
          .throwOnError()
      ).data,
    ).toEqual([]);
    expect(
      (
        await table()
          .update({ payload: "changed" })
          .eq("user_id", owner.owner)
          .select()
          .throwOnError()
      ).data,
    ).toEqual([]);
    expect(
      (await table().insert({ ...pair, slot: 2, user_id: owner.owner })).error
        ?.code,
    ).toBe("42501");
    expect((await table().insert({ ...pair, slot: 4 })).error?.code).toBe(
      "23514",
    );
    await expect(owner.write(1, crypto.randomUUID(), null)).rejects.toThrow();
    await expect(
      owner.write(1, crypto.randomUUID(), { ...pair, payload: "stale" }),
    ).rejects.toThrow();
    expect(await owner.load(1, pair.revision)).toEqual({
      payload: pair.payload,
      backup: pair.backup,
    });
  } finally {
    await owner.write(1, pair.revision, null);
  }
  expect((await owner.versions()).size).toBe(0);
});

test("manual and automatic saves, cloud restore, import, recovery and offline deletion survive reload", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const synced = () =>
    expect(page.locator("footer")).toContainText("雲端已同步");
  const copies = () =>
    page.evaluate(() => [
      localStorage.getItem("fog.trip.1"),
      localStorage.getItem("fog.trip.1.backup"),
    ]);
  const clearCache = () =>
    page.evaluate(() => {
      for (const k of Object.keys(localStorage))
        if (k.startsWith("fog.trip.")) localStorage.removeItem(k);
    });
  await page.goto("/?seed=77");
  await expect(page.locator("footer")).toContainText("首次存檔時啟用雲端");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  await tap("手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  await expect(page.getByRole("status")).toContainText("雲端已同步");
  await tap("返回主選單");
  await synced();
  const original = await copies();
  expect(original.map((raw) => JSON.parse(raw!).state.p.lamp)).toEqual([
    true,
    false,
  ]);
  await clearCache();
  await page.reload();
  await synced();
  expect(await copies()).toEqual(original);
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  expect(await page.evaluate(() => window.fog.g.p.lamp)).toBe(true);
  await page.keyboard.press("Escape");
  await tap("返回主選單");
  await synced();
  await tap("存檔管理");
  const rows = page.locator(".save-row");
  const ready = () =>
    expect(page.locator(".cloud-save")).toContainText("雲端已同步");
  await rows
    .nth(1)
    .locator("input")
    .setInputFiles({
      name: "saved.json",
      mimeType: "application/json",
      buffer: Buffer.from(original[0]!),
    });
  await expect(rows.nth(1)).toContainText("繼續");
  await ready();
  const backup = (await copies())[1];
  page.once("dialog", (d) => d.accept());
  await rows.first().getByText("復原備份").click();
  await ready();
  expect((await copies())[0]).toBe(backup);
  const recovered = await copies();
  await clearCache();
  await page.reload();
  await synced();
  expect(await copies()).toEqual(recovered);
  await tap("存檔管理");
  await expect(rows.nth(1)).toContainText("繼續");
  await context.setOffline(true);
  await rows.first().getByText("刪除").click();
  await tap("確認刪除");
  await expect(page.locator(".cloud-save")).toContainText("雲端未同步");
  expect(await copies()).toEqual([null, null]);
  await page.goto("about:blank");
  await context.setOffline(false);
  const removal = page.waitForResponse(
    (r) =>
      r.request().method() === "DELETE" &&
      r.url().includes("/rest/v1/game_saves"),
  );
  await page.goto("/");
  expect((await removal).ok()).toBe(true);
  await synced();
  await clearCache();
  await page.reload();
  await synced();
  await tap("存檔管理");
  await expect(rows.first()).toContainText("尚無旅程");
  await expect(rows.nth(1)).toContainText("繼續");
  await rows.nth(1).getByText("刪除").click();
  await tap("確認刪除");
  await ready();
  await page.reload();
  await synced();
  await expect(page.getByText("繼續遊戲")).toHaveCount(0);
  expect(errors).toEqual([]);
});
