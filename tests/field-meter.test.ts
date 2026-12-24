import { test, expect } from "vitest";
import { FieldMeter } from "../packages/shared/field-meter";
test("foreground profiling excludes pauses and keeps only the last 120 half-minute windows", () => {
  const m = new FieldMeter(10, () => ({ textures: 6 }));
  m.frame(110, 1, 1);
  for (let i = 1; i <= 95; i++) m.frame(110 + i * 16.1, 130, 300);
  for (let i = 1; i <= 5; i++) m.frame(110 + 95 * 16.1 + i * 32, 130, 300);
  m.interrupt();
  m.frame(100000, 0, 0);
  const a = m.report();
  expect(a.firstFrameMs).toBe(100);
  expect(a.partial).toMatchObject({
    frames: 100,
    p95Ms: 16.25,
    draws: 130,
    triangles: 300,
    resources: { textures: 6 },
  });
  expect(a.totalActiveMs).toBeCloseTo(1689.5);
  for (let i = 1; i <= 121 * 1500; i++) m.frame(100000 + 20 * i, 100, 150);
  const b = m.report();
  expect(b.windows).toHaveLength(120);
  expect(b.dropped).toBe(1);
  expect(b.windows.at(-1)).toMatchObject({
    fps: 50,
    p95Ms: 20,
    activeMs: 30000,
  });
});
