import { expect, test } from "vitest";
import { NodeIO } from "@gltf-transform/core";
import catalog from "../assets/processed/catalog.json";
import registry from "../assets/processed/registry.json";
import radii from "../packages/content/radii.json";
import dimensions from "../packages/content/dimensions.json";
import { generate, canWalk } from "../packages/world";
import { getBounds } from "@gltf-transform/functions";
import { appearance } from "../packages/engine/neighbors";

test("six independent residents and all combinations retain deterministic wardrobe IDs", async () => {
  const styles = new Set<number>();
  for (let id = 0; id < 240; id++) {
    const look = appearance(77, id);
    expect(look).toEqual(appearance(77, id));
    styles.add(look.style);
    expect(look.base).toBe(look.style % 6);
  }
  expect(styles.size).toBe(18);
  const residents = Object.values(catalog.entries).filter(
    (a) => a.type === "resident",
  );
  expect(
    new Set(residents.map((a) => a.origin[0])).size,
  ).toBeGreaterThanOrEqual(6);
  const io = new NodeIO();
  for (const descriptor of residents) {
    const root = (
      await io.read("assets/processed" + descriptor.path)
    ).getRoot();
    if (descriptor.path === "/resident4.glb")
      expect(
        root.listMaterials().every((m) => m.getAlphaMode() === "OPAQUE"),
      ).toBe(true);
    for (const name of ["satchel", "daypack"]) {
      const bag = root.listNodes().find((n) => n.getName() === name);
      expect(bag?.getSkin()).toBe(root.listSkins()[0]);
      expect(
        bag?.getMesh()?.listPrimitives()[0].getIndices()?.getCount(),
      ).toBeGreaterThan(600);
    }
  }
});
test("coat and skeleton refinements survive both detail levels", async () => {
  const io = new NodeIO();
  expect(new Set(registry.map((a) => a.anatomy.coat)).size).toBe(9);
  expect(new Set(registry.map((a) => a.near.triangles)).size).toBe(9);
  for (const entry of registry) {
    expect(entry.collider.radius).toBe(radii[entry.id]);
    expect(entry.collider.radius).toBeLessThan(0.32 / 1.1);
    for (const path of [entry.model, entry.lod]) {
      const root = (await io.read("assets/processed" + path)).getRoot();
      const joints = root
        .listSkins()[0]
        .listJoints()
        .map((n) => n.getName());
      expect(joints).toEqual(
        expect.arrayContaining(["lumbar", "scapulaL", "scapulaR"]),
      );
      for (const clip of root.listAnimations()) {
        const paws = clip
          .listChannels()
          .filter(
            (c) =>
              c.getTargetNode()?.getName().startsWith("paw") &&
              c.getTargetPath() === "translation",
          );
        expect(paws.length).toBe(4);
        for (const ch of paws) {
          const a = ch.getSampler()!.getOutput()!;
          const lengths = Array.from({ length: a.getCount() }, (_, i) =>
            Math.hypot(...a.getElement(i, [0, 0, 0])),
          );
          expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(
            0.0001,
          );
        }
      }
    }
  }
});
test("prop dimensions retain aspect ratios after export", async () => {
  const io = new NodeIO();
  for (const [name, axes] of Object.entries(dimensions)) {
    const doc = await io.read("assets/processed/" + name + ".glb");
    const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
    expect(min[1]).toBeCloseTo(0, 4);
    for (let i = 0; i < 3; i++) expect(max[i] - min[i]).toBeCloseTo(axes[i], 4);
    expect(Math.min(...axes)).toBeLessThan(0.95);
  }
});
test("facades vary within a row and floor plans keep the entrance and spawn clear", () => {
  const types = new Set<number>(),
    layouts = new Set<string>();
  for (let seed = 1; seed <= 32; seed++) {
    const blocks = generate(seed);
    for (const b of blocks) {
      if (b.id % 4) expect(b.facade).not.toBe(blocks[b.id - 1].facade);
      types.add(b.facade);
      if (!b.house) continue;
      layouts.add(
        JSON.stringify(
          b.objects.map(({ x, z, w, d }) => [Math.abs(x), z, w, d]),
        ),
      );
      for (const x of [-1, 0, 1])
        if (!canWalk({ x, z: -1.38 }, blocks, b))
          throw Error("blocked pet spawn " + b.id);
      for (let z = -5; z <= 3; z += 0.25)
        if (!canWalk({ x: 0, z }, blocks, b))
          throw Error("blocked passage " + b.id);
    }
  }
  expect(layouts.size).toBeGreaterThanOrEqual(4);
  expect(types.size).toBe(6);
});
