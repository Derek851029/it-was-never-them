import { checkFoley } from "./foley.mjs";
import { furnishings, validateProps, props } from "./props.mjs";
import { people, validatePeople, residents } from "./residents.mjs";
import fs from "node:fs";
import { createHash } from "node:crypto";
import sources from "./sources.json" with { type: "json" };
import assert from "node:assert/strict";
import { NodeIO } from "@gltf-transform/core";
import { dedup, prune, getBounds } from "@gltf-transform/functions";
import { road } from "./fetch.mjs";
import { imports, validateRig } from "./imports.mjs";
import { checkLegacy } from "./legacy.mjs";
import { source, buildPet, lowDetail } from "./animals.mjs";
import { anatomy } from "./anatomy.mjs";
import { states } from "./motion.mjs";
import radii from "../../packages/content/radii.json" with { type: "json" };
import breeds from "../../packages/content/breeds.json" with { type: "json" };
const io = new NodeIO(),
  out = "assets/processed/",
  cache = "assets/source/";
for (const path of [out, cache]) fs.mkdirSync(path, { recursive: true });
const registry = breeds.map((breed, id) => ({
  id,
  breed,
  type: "skinned",
  source: source(id) + ".glb",
  model: "/pet" + id + ".glb",
  lod: "/far" + id + ".glb",
  license: "CC-BY-4.0",
  texture: "embedded",
  joints: { body: "thorax", head: "head", tail: "tail", mouth: "jaw" },
  clips: Object.fromEntries(states.map((s) => [s, s])),
  anatomy: anatomy[id],
  collider: { radius: radii[id] },
}));
function describe(doc) {
  const root = doc.getRoot(),
    { min, max } = getBounds(root.listScenes()[0]);
  return {
    bounds: max.map((x, i) => x - min[i]),
    triangles: root
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((a, p) => a + p.getIndices().getCount() / 3, 0),
  };
}
// Keep the breed array stable for existing clients. This second index covers
// every production GLB, including the actual content of each exported LOD.
async function catalog() {
  const entries = {};
  async function add(id, type, originals, usage) {
    const path = id + ".glb";
    const bytes = fs.readFileSync(out + path);
    const doc = await io.readBinary(bytes);
    const root = doc.getRoot();
    const origin = originals.map((name) => name + ".glb");
    for (const name of origin)
      assert(sources[name].license.startsWith("CC-BY-4.0"));
    const info = describe(doc);
    assert(
      info.bounds.every((v) => Number.isFinite(v) && v > 0) &&
        info.triangles > 0,
      id,
    );
    entries[id] = {
      type,
      path: "/" + path,
      origin,
      license: "CC-BY-4.0",
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      ...info,
      materials: root.listMaterials().map((m) => ({
        name: m.getName(),
        albedo: m.getBaseColorTexture()?.getSize() ?? null,
        normal: m.getNormalTexture()?.getSize() ?? null,
      })),
      skeletons: root
        .listSkins()
        .map((s) => s.listJoints().map((n) => n.getName())),
      animations: root.listAnimations().map((a) => a.getName()),
      ...usage,
    };
  }
  for (const item of registry) {
    for (const key of ["pet", "far"]) {
      await add(key + item.id, "animal", [source(item.id)], {
        breed: item.breed,
        mapping: item.clips,
        collider: item.collider,
        alternate: (key === "pet" ? "far" : "pet") + item.id,
      });
    }
  }
  for (const i of residents.keys())
    await add("resident" + i, "resident", residents[i].sources, {
      unit: "cm",
      placement: "visiblePeople",
    });
  for (const [key, [id]] of Object.entries(props))
    await add(key, "prop", [id], {
      unit: "normalized",
      placement: "city",
      ...(key === "kibble" ? { surface: "packaging" } : {}),
    });
  return { version: 1, entries };
}
const stages = {
  async fetch() {
    await road();
    await imports();
  },
  async generate() {
    for (const item of registry)
      await io.write(cache + item.model, await buildPet(item.id));
  },
  async convert() {
    await people();
    await furnishings();
    for (const item of registry) {
      const doc = await io.read(cache + item.model);
      await lowDetail(doc);
      await io.write(cache + item.lod, doc);
    }
  },
  async optimize() {
    for (const item of registry) {
      for (const path of [item.model, item.lod]) {
        const doc = await io.read(cache + path);
        await doc.transform(dedup(), prune());
        // glTF core supports normalized skin weights. Largest remainders give
        // each vertex an exact sum of 255 even after mesh simplification.
        for (const mesh of doc.getRoot().listMeshes())
          for (const p of mesh.listPrimitives()) {
            const w = p.getAttribute("WEIGHTS_0"),
              bytes = new Uint8Array(w.getCount() * 4);
            for (let k = 0; k < w.getCount(); k++) {
              const weights = w.getElement(k, []),
                sum = weights.reduce((a, b) => a + b, 0);
              const exact = weights.map((x) => (255 * x) / sum);
              const row = exact.map(Math.floor);
              let deficit = 255 - row.reduce((a, b) => a + b, 0);
              for (const j of [0, 1, 2, 3].sort(
                (a, b) => exact[b] - row[b] - (exact[a] - row[a]),
              ))
                if (deficit-- > 0) row[j]++;
              bytes.set(row, 4 * k);
            }
            w.setArray(bytes).setNormalized(true);
            const uv = p.getAttribute("TEXCOORD_0");
            if (uv.getArray().every((v) => v >= 0 && v <= 1))
              uv.setArray(
                Uint16Array.from(uv.getArray(), (v) => Math.round(65535 * v)),
              ).setNormalized(true);
          }
        await io.write(out + path, doc);
      }
      item.near = describe(await io.read(out + item.model));
      item.far = describe(await io.read(out + item.lod));
    }
    fs.writeFileSync(out + "registry.json", JSON.stringify(registry, null, 2));
    fs.writeFileSync(
      out + "catalog.json",
      JSON.stringify(await catalog(), null, 2),
    );
  },
  async validate() {
    assert.match(
      fs.readFileSync(out + "credits.txt", "utf8"),
      /^\uFEFFIt Was Never Them • 3D assets \/ 素材署名/,
      "credits.txt must identify UTF-8 when served without a charset",
    );
    checkFoley();
    await validatePeople();
    await validateProps();
    const actual = JSON.parse(fs.readFileSync(out + "registry.json"));
    for (const item of registry) {
      for (const [key, path] of [
        ["near", item.model],
        ["far", item.lod],
      ]) {
        const doc = await io.read(out + path);
        item[key] = describe(doc);
        validateRig(doc.getRoot(), item.joints, item.clips);
        for (const p of doc
          .getRoot()
          .listMeshes()
          .flatMap((m) => m.listPrimitives())) {
          assert(
            p.listTargets().length &&
              p
                .listTargets()[0]
                .getAttribute("POSITION")
                .getArray()
                .every(Number.isFinite),
          );
          const lid = p.listTargets()[1].getAttribute("POSITION").getArray();
          assert(
            lid.every(Number.isFinite) && lid.some((v) => Math.abs(v) > 0.001),
            path + " eyelids",
          );
          assert.equal(p.getMaterial().getMetallicFactor(), 0);
          assert(p.getAttribute("COLOR_0").getArray().every(Number.isFinite));
        }
      }
      assert(item.near.triangles > item.far.triangles);
      assert(
        fs.statSync(out + item.lod).size < fs.statSync(out + item.model).size,
      );
    }
    assert.deepEqual(actual, registry);
    for (const name of [
      "title",
      "road",
      "concrete_wall_007",
      "wood_floor_deck",
    ])
      assert.equal(
        fs.readFileSync(out + name + ".jpg").readUInt16BE(0),
        0xffd8,
      );
    assert.deepEqual(
      JSON.parse(fs.readFileSync(out + "catalog.json")),
      await catalog(),
    );
    await checkLegacy();
    console.log(
      "Verified 18 imported animal rigs and isolated legacy regression fixtures",
    );
  },
};
for (const name of process.argv[2] === "build"
  ? Object.keys(stages)
  : [process.argv[2]])
  await stages[name]();
