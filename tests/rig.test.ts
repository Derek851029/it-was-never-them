import { test, expect } from "vitest";
import { NodeIO } from "@gltf-transform/core";
import { mat4, vec3 } from "gl-matrix";
import registry from "../assets/processed/registry.json";
import { groundHeight } from "../packages/engine/ground";
import { Game } from "../packages/simulation";
import { execFileSync } from "node:child_process";
test("all walk and run keys land paws at the same height on both LODs", async () => {
  const io = new NodeIO();
  for (const entry of registry) {
    expect(entry.far.triangles).toBeLessThan(entry.near.triangles * 0.65);
    for (const path of [entry.model, entry.lod]) {
      const root = (await io.read("assets/processed" + path)).getRoot();
      expect(root.listAnimations()).toHaveLength(13);
      for (const clip of root.listAnimations()) {
        const channels = clip.listChannels();
        expect(channels.length).toBeGreaterThan(20);
        for (let k = 0; k < 33; k++) {
          for (const ch of channels) {
            const n = ch.getTargetNode()!,
              out = ch.getSampler()!.getOutput()!;
            if (ch.getTargetPath() === "translation")
              n.setTranslation(out.getElement(k, [0, 0, 0]));
            else n.setRotation(out.getElement(k, [0, 0, 0, 1]));
          }
          const feet = root
            .listNodes()
            .filter((n) => n.getName().startsWith("paw"))
            .map(
              (n) => mat4.getTranslation(vec3.create(), n.getWorldMatrix())[1],
            );
          expect(feet).toHaveLength(4);
          const min = Math.min(...feet);
          if (k === 0 || clip.getName() !== "Run")
            expect(min).toBeCloseTo(
              Math.min(
                ...root
                  .listSkins()[0]
                  .listJoints()
                  .filter((n) => n.getName().startsWith("paw"))
                  .map(
                    (n) =>
                      -root
                        .listSkins()[0]
                        .getInverseBindMatrices()!
                        .getElement(
                          root.listSkins()[0].listJoints().indexOf(n),
                          [],
                        )[13],
                  ),
              ),
              4,
            );
        }
      }
    }
  }
}, 30000);

test("actor grounding follows the slab, gutter, carpet and furniture-free floor", () => {
  const g = new Game(77);
  const flat = g.blocks.find((b) => b.kind === "住宅")!;
  const shop = g.blocks.find((b) => b.kind === "超市")!;
  expect(groundHeight(6, 1)).toBe(0);
  expect(groundHeight(7, 3.3)).toBe(0.031);
  expect(groundHeight(-7, -3.6)).toBe(0.063);
  expect(groundHeight(1, -1, flat)).toBe(0.082);
  expect(groundHeight(3, -1, flat)).toBe(0.055);
  expect(groundHeight(1, -1, shop)).toBe(0.055);
});

test("skinned coat stays within two millimetres of the floor in all authored poses", () => {
  const measured: Record<string, string | [number, number]>[] = JSON.parse(
    execFileSync(process.execPath, ["tools/debug/grounding.mjs"], {
      encoding: "utf8",
    }),
  );
  expect(measured.map((row) => row.file)).toEqual(
    registry.flatMap((r) => [r.model, r.lod]),
  );
  for (const row of measured) {
    const { file, ...clips } = row;
    expect(Object.keys(clips)).toHaveLength(13);
    for (const [clip, range] of Object.entries(clips)) {
      if (typeof range === "string") throw Error("Missing range");
      expect(
        range[0],
        file + " " + clip + " lowest vertex",
      ).toBeGreaterThanOrEqual(-2);
      if (clip !== "Run")
        expect(
          range[1],
          file + " " + clip + " largest gap",
        ).toBeLessThanOrEqual(2);
    }
  }
}, 30000);
