import { test, expect } from "vitest";
import { random, shuffle } from "../packages/shared";
test("per-session streams", () => {
  const a = random(42),
    b = random(42);
  expect(shuffle([1, 2, 3, 4], a)).toEqual(shuffle([1, 2, 3, 4], b));
  expect(a()).not.toBe(random(24)());
});
