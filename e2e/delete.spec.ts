import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});

test("touch deletion works without native dialogs and cannot delete a changed slot", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    window.confirm = () => {
      throw Error("Native dialogs unavailable");
    };
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-touch", "true");
  await page.evaluate(() => {
    localStorage.setItem("fog.trip.2.backup", "corrupt");
    localStorage.setItem("fog.trip.3", "unrelated");
  });
  await page.getByText("存檔管理").tap();
  const row = page.locator(".save-row").nth(1);
  const action = (name: string) =>
    row.getByRole("button", { name, exact: true });
  await action("刪除").tap();
  await action("取消").tap();
  expect(
    await page.evaluate(() => localStorage.getItem("fog.trip.2.backup")),
  ).toBe("corrupt");
  await action("刪除").tap();
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate(() => localStorage.setItem("fog.trip.2", "newer"));
  await expect(action("確認刪除")).toHaveCount(0);
  await other.close();
  await action("刪除").tap();
  await action("確認刪除").tap();
  await expect(row).toContainText("尚無旅程");
  await page.reload();
  await page.getByText("存檔管理").tap();
  await expect(row).toContainText("尚無旅程");
  expect(
    await page.evaluate(() => [
      localStorage.getItem("fog.trip.2"),
      localStorage.getItem("fog.trip.2.backup"),
      localStorage.getItem("fog.trip.3"),
    ]),
  ).toEqual([null, null, "unrelated"]);
  expect(errors).toEqual([]);
});
