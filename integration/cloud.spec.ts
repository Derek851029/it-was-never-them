import { expect, test, type Page } from "@playwright/test";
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

function watch(page: Page) {
  const errors: string[] = [],
    writes: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("request", (r) => {
    if (
      r.url().includes("/rest/v1/game_saves") &&
      ["POST", "PATCH", "DELETE"].includes(r.method())
    )
      writes.push(r.method());
  });
  const readback = () =>
    page
      .waitForResponse((r) => {
        const u = new URL(r.url());
        return (
          r.request().method() === "GET" &&
          u.pathname === "/rest/v1/game_saves" &&
          u.searchParams.get("select") === "payload,backup" &&
          u.searchParams.get("slot") === "eq.1"
        );
      })
      .then(async (response) => {
        expect(response.ok()).toBe(true);
        return (await response.json()) as {
          payload: string;
          backup: string | null;
        };
      });
  const disk = () =>
    page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith("fog.trip.")),
    );
  const synced = () =>
    expect(page.locator("footer")).toContainText("雲端已同步");
  const empty = () =>
    expect(page.locator("footer")).toContainText("手動存檔至雲端");
  return { errors, writes, readback, disk, synced, empty };
}

test("manual saves only, cloud restore, import, recovery and offline deletion survive reload", async ({
  page,
  context,
}) => {
  const { errors, writes, readback, disk, synced, empty } = watch(page);
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const save = async () => {
    const pair = readback();
    await tap("手動存檔至雲端");
    await expect(page.getByRole("status")).toContainText(
      "手動存檔完成 · 雲端欄位 1",
    );
    return pair;
  };
  await page.goto("/?seed=77");
  await empty();
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.keyboard.press("Escape");
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide")),
  );
  expect(writes).toEqual([]);
  expect(await disk()).toEqual([]);
  const first = await save();
  expect(first.backup).toBeNull();
  await tap("回到街坊");
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  expect(writes).toEqual(["POST"]);
  const original = await save();
  expect(original.backup).toBe(first.payload);
  expect(
    [original.payload, original.backup].map(
      (raw) => JSON.parse(raw!).state.p.lamp,
    ),
  ).toEqual([true, false]);
  await tap("返回主選單");
  await synced();
  expect(await disk()).toEqual([]);
  const download = readback();
  await page.reload();
  await synced();
  expect(await download).toEqual(original);
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  expect(await page.evaluate(() => window.fog.g.p.lamp)).toBe(true);
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  await tap("返回主選單");
  await tap("不存檔返回主選單");
  await synced();
  expect(writes).toEqual(["POST", "PATCH"]);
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
      buffer: Buffer.from(original.payload),
    });
  await expect(rows.nth(1)).toContainText("繼續");
  await ready();
  await rows.first().getByText("復原備份").click();
  const recovery = readback();
  await tap("確認復原");
  await ready();
  const recovered = await recovery;
  expect(recovered).toEqual({
    payload: original.backup,
    backup: original.payload,
  });
  const reread = readback();
  await page.reload();
  await synced();
  expect(await reread).toEqual(recovered);
  await tap("存檔管理");
  await expect(rows.nth(1)).toContainText("繼續");
  await context.setOffline(true);
  await rows.first().getByText("刪除").click();
  await tap("確認刪除");
  await expect(page.locator(".cloud-save")).toContainText("雲端未同步");
  expect(await disk()).toEqual([]);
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
  await page.reload();
  await synced();
  await tap("存檔管理");
  await expect(rows.first()).toContainText("尚無旅程");
  await expect(rows.nth(1)).toContainText("繼續");
  await rows.nth(1).getByText("刪除").click();
  await tap("確認刪除");
  await expect(page.locator(".cloud-save")).toContainText("手動存檔至雲端");
  await page.reload();
  await empty();
  await expect(page.getByText("繼續遊戲")).toHaveCount(0);
  expect(writes).toEqual([
    "POST",
    "PATCH",
    "POST",
    "PATCH",
    "DELETE",
    "DELETE",
  ]);
  expect(await disk()).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe("phone", () => {
  test.use({ hasTouch: true, viewport: { width: 812, height: 375 } });
  test("full storage migrates both generations, keeps the session, and settings can exit without native prompts", async ({
    page,
    context,
  }) => {
    const { errors, writes, readback, disk, synced, empty } = watch(page);
    const tap = (name: string) =>
      page.getByRole("button", { name, exact: true }).tap();
    await page.goto("/");
    await empty();
    const { payload, backup } = await page.evaluate(async () => {
      const src = "/packages/simulation/";
      const { Game } = await import(src + "index.ts");
      const { Archive, readSlot } = await import(src + "archive.ts");
      const archive = new Archive(readSlot(1));
      const g = new Game(77);
      g.trip.begin(g);
      const backup: string = archive.export(g);
      g.key("f");
      const payload: string = archive.export(g);
      return { payload, backup };
    });
    await page.addInitScript(
      ({ payload, backup }) => {
        if (!sessionStorage.getItem("seeded")) {
          sessionStorage.setItem("seeded", "1");
          localStorage.setItem("fog.trip.1", payload);
          localStorage.setItem("fog.trip.1.backup", backup);
          localStorage.setItem("unrelated", "keep");
        }
        const put = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (this === localStorage)
            throw new DOMException("full", "QuotaExceededError");
          put.call(this, k, v);
        };
        window.confirm = () => {
          throw Error("native prompt");
        };
      },
      { payload, backup },
    );
    const migrated = readback();
    await page.goto("/");
    await synced();
    expect(await migrated).toEqual({ payload, backup });
    expect(await disk()).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem("unrelated"))).toBe(
      "keep",
    );
    await tap("存檔管理");
    await expect(page.locator(".cloud-save")).toContainText("已清除本機副本");
    const after = readback();
    await page.reload();
    await synced();
    expect(await after).toEqual({ payload, backup });
    await page.getByText("繼續遊戲").tap();
    await page.locator(".hud").waitFor();
    await expect(page.getByLabel("手電筒")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await tap("手電筒");
    await tap("暫停");
    await tap("設定");
    await page
      .locator("article")
      .evaluate((e) => (e.scrollTop = e.scrollHeight));
    await expect(
      page.getByRole("button", { name: "返回主選單" }),
    ).toBeInViewport({ ratio: 1 });
    await tap("返回主選單");
    await tap("取消");
    await tap("回到暫停");
    await tap("設定");
    await context.setOffline(true);
    await tap("返回主選單");
    await tap("存到雲端並離開");
    await expect(page.getByRole("dialog")).toContainText("離線");
    await tap("取消");
    expect(writes).toEqual(["POST"]);
    await context.setOffline(false);
    await tap("回到暫停");
    await expect(
      page.getByRole("button", { name: "手動存檔至雲端" }),
    ).toBeEnabled();
    await tap("設定");
    await tap("返回主選單");
    const latest = readback();
    await tap("存到雲端並離開");
    await synced();
    const saved = await latest;
    expect(JSON.parse(saved.payload).state.p.lamp).toBe(false);
    expect(saved.backup).toBe(payload);
    expect(await disk()).toEqual([]);
    const reload = readback();
    await page.reload();
    await synced();
    expect(await reload).toEqual(saved);
    await tap("存檔管理");
    await tap("刪除");
    await tap("確認刪除");
    await expect(page.locator(".cloud-save")).toContainText("手動存檔至雲端");
    await page.reload();
    await empty();
    expect(writes).toEqual(["POST", "PATCH", "DELETE"]);
    expect(errors).toEqual([]);
  });
});

test("saving before restart reserves the next available cloud slot", async ({
  page,
}) => {
  const { writes, errors, empty, disk, synced } = watch(page);
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/?seed=77");
  await empty();
  await page.getByText("開始新遊戲").click();
  await page.locator(".hud").waitFor();
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  await press("重新開始");
  await press("存到雲端並離開");
  await expect(page.locator("article")).toHaveCount(0);
  await page.locator(".hud").waitFor();
  expect(await page.evaluate(() => window.fog.g.p.lamp)).toBe(false);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toContainText("欄位 2");
  await press("手動存檔至雲端");
  await expect(page.getByRole("status")).toContainText(
    "手動存檔完成 · 雲端欄位 2",
  );
  await press("返回主選單");
  await synced();
  await page.reload();
  await synced();
  await press("存檔管理");
  await expect(
    page.getByRole("button", { name: "繼續", exact: true }),
  ).toHaveCount(2);
  expect(writes).toEqual(["POST", "POST"]);
  expect(await disk()).toEqual([]);
  expect(errors).toEqual([]);
});
