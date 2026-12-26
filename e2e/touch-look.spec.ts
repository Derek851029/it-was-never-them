import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 812, height: 375 },
  hasTouch: true,
  isMobile: true,
});

test.beforeEach(async ({ page }) => {
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".stick").waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    Object.assign(g.p, g.blocks[8].door);
    refresh();
  });
});

test("a held camera finger can keep turning across a second finger's door tap", async ({
  page,
}) => {
  const session = await page.context().newCDPSession(page);
  const look = (x: number) => ({ id: 1, x, y: 148 });
  const door = (await page
    .getByRole("button", { name: "進門" })
    .boundingBox())!;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [look(380)],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [look(420)],
  });
  await expect
    .poll(() => page.evaluate(() => window.fog.g.p.yaw))
    .toBeGreaterThan(1);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [look(420), { id: 2, x: door.x + 20, y: door.y + 20 }],
  });
  await expect(page.getByRole("button", { name: "購物" })).toBeVisible();
  expect(await page.evaluate(() => window.fog.g.p.yaw)).toBe(0);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [look(490), { id: 2, x: door.x + 20, y: door.y + 20 }],
  });
  await expect
    .poll(() => page.evaluate(() => window.fog.g.p.yaw))
    .toBeGreaterThan(0.4);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator("article")).toHaveCount(0);
});

test("pointer release and cancellation unlock the next drag even without lostpointercapture", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Emulate an interrupted capture notification without synthesizing a game input.
  await page.evaluate(() =>
    window.addEventListener(
      "lostpointercapture",
      (e) => e.stopImmediatePropagation(),
      true,
    ),
  );
  const session = await page.context().newCDPSession(page);
  const swipe = async (type: "touchEnd" | "touchCancel") => {
    const yaw = await page.evaluate(() => window.fog.g.p.yaw);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ id: 1, x: 365, y: 137 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ id: 1, x: 435, y: 157 }],
    });
    await session.send("Input.dispatchTouchEvent", { type, touchPoints: [] });
    await expect
      .poll(() => page.evaluate(() => window.fog.g.p.yaw))
      .toBeGreaterThan(yaw + 0.4);
  };
  await swipe("touchEnd");
  await swipe("touchCancel");
  await swipe("touchEnd");
  await page.getByRole("button", { name: "進門" }).tap();
  await page.getByRole("button", { name: "購物" }).tap();
  await page.getByRole("button", { name: "關閉", exact: true }).tap();
  await swipe("touchEnd");
  await page.getByRole("button", { name: "離開" }).tap();
  await swipe("touchEnd");
  expect(errors).toEqual([]);
});

test("pump room transitions reset movement and leave the camera and HUD gaps usable", async ({
  page,
}) => {
  const session = await page.context().newCDPSession(page);
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.trip.book.receiver = 2;
    g.trip.book.chapter = 5;
    g.travel(g.trip.address(g, "廢屋"));
    refresh();
  });
  await tap("調查");
  await expect(page.locator(".clock")).toContainText("地下泵房");
  const left = (await page.locator(".stick").boundingBox())!;
  const stick = { x: left.x + left.width / 2, y: left.y + 12, id: 1 };
  const exit = (await page
    .getByRole("button", { name: "離開" })
    .boundingBox())!;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [stick],
  });
  await expect
    .poll(() => page.evaluate(() => window.fog.g.p.noise))
    .toBeGreaterThan(0);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [stick, { x: exit.x + 20, y: exit.y + 20, id: 2 }],
  });
  await expect(page.locator(".clock")).toContainText("廢屋");
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      { ...stick, y: stick.y - 15 },
      { x: exit.x + 20, y: exit.y + 20, id: 2 },
    ],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect(await page.evaluate(() => window.fog.g.stick.z)).toBe(0);
  const gap = await page.locator(".actions").evaluate((el) => {
    const [first, second] = Array.from(el.children, (child) =>
      child.getBoundingClientRect(),
    );
    const x = (first.left + second.right) / 2,
      y = first.top + 20;
    return { x, y, target: document.elementFromPoint(x, y)?.className };
  });
  expect(gap.target).toBe("swipe");
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: gap.x, y: gap.y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: gap.x - 85, y: gap.y - 40 }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { scene } = window.fog as typeof window.fog & {
          scene: { activeCamera: { rotation: { x: number; y: number } } };
        };
        const r = scene.activeCamera.rotation;
        return r.y < -0.5 && r.x < -0.1;
      }),
    )
    .toBe(true);
});
