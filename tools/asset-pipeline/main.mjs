import fs from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { dedup, prune } from "@gltf-transform/functions";
import { animal, joints, clips } from "./model.mjs";
import { road } from "./fetch.mjs";
import breeds from "../../packages/content/breeds.json" with { type: "json" };
import assert from "node:assert/strict";
const io = new NodeIO(),
  out = "assets/processed/",
  cache = "assets/source/";
fs.mkdirSync(cache, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const registry = breeds.map((breed, i) => ({
  id: i,
  type: "skinned",
  breed,
  model: "/pet" + i + ".glb",
  lod: "/far" + i + ".glb",
  texture: "COLOR_0",
  embeddedTexture: "undercoat",
  joints,
  clips,
  license: "original",
  fallback: "procedural",
  collider: { radius: i === 8 ? 0.19 : 0.27 },
  bounds: [0.6, 1.25, 1.6],
}));
const stages = {
  fetch: road,
  generate: async () => {
    for (const { id } of registry)
      for (const low of [true, false])
        await io.write(
          cache + (low ? "far" : "pet") + id + ".gltf",
          animal(id, low),
        );
  },
  convert: async () => {
    for (const { model, lod } of registry)
      for (const name of [model, lod])
        await io.write(
          cache + name,
          await io.read(cache + name.replace(".glb", ".gltf")),
        );
  },
  optimize: async () => {
    for (const { model, lod } of registry)
      for (const name of [model, lod]) {
        const doc = await io.read(cache + name);
        await doc.transform(dedup(), prune());
        await io.write(out + name, doc);
      }
    fs.writeFileSync(out + "registry.json", JSON.stringify(registry));
  },
  validate: async () => {
    assert.deepEqual(
      JSON.parse(fs.readFileSync(out + "registry.json")),
      registry,
    );
    for (const { model, lod } of registry) {
      assert(fs.statSync(out + lod).size < fs.statSync(out + model).size);
      for (const name of [model, lod]) {
        const root = (await io.read(out + name)).getRoot();
        assert.deepEqual(
          root
            .listSkins()[0]
            .listJoints()
            .map((j) => j.getName()),
          joints,
        );
        assert.deepEqual(
          root.listAnimations().map((a) => a.getName()),
          Object.keys(clips),
        );
        const mesh = root.listMeshes()[0].listPrimitives()[0];
        assert(mesh.listTargets().length);
        const count = mesh.getAttribute("POSITION").getCount();
        for (const key of [
          "POSITION",
          "NORMAL",
          "COLOR_0",
          "TEXCOORD_0",
          "WEIGHTS_0",
        ]) {
          const data = mesh.getAttribute(key);
          assert.equal(data.getCount(), count);
          assert(data.getArray().every(Number.isFinite));
        }
        assert(
          mesh
            .getIndices()
            .getArray()
            .every((v) => v < count),
        );
        assert.equal(mesh.getMaterial().getMetallicFactor(), 0);
        assert.equal(
          mesh.getMaterial().getBaseColorTexture().getName(),
          "undercoat",
        );
        // Every section of the tail must connect to the next. Previously
        // separated pieces were visible through the gaps as the tail swayed.
        const vertices = mesh.getAttribute("JOINTS_0").getArray();
        const indices = mesh.getIndices().getArray();
        const links = new Map();
        for (let k = 0; k < indices.length; k += 3) {
          const tri = indices.subarray(k, k + 3);
          if (vertices[tri[0] * 4] !== joints.indexOf("tail")) continue;
          for (const v of tri) {
            if (!links.has(v)) links.set(v, new Set());
            for (const u of tri) links.get(v).add(u);
          }
        }
        const seen = new Set([links.keys().next().value]);
        for (const v of seen) for (const next of links.get(v)) seen.add(next);
        assert.equal(seen.size, links.size, "Disconnected tail: " + name);
        assert(
          mesh
            .getAttribute("JOINTS_0")
            .getArray()
            .every((v) => v < joints.length),
        );
      }
    }
    for (const name of [
      "title",
      "road",
      "concrete_wall_007",
      "wood_floor_deck",
    ])
      assert(fs.readFileSync(out + name + ".jpg").readUInt16BE(0) === 0xffd8);
    console.log("18 skinned GLBs verified");
  },
};
const task = process.argv[2];
for (const name of task === "build" ? Object.keys(stages) : [task])
  await stages[name]();
