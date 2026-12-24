import { NodeIO } from "@gltf-transform/core";
import {
  getBounds,
  flatten,
  join,
  prune,
  dedup,
  simplify,
  transformMesh,
} from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { mat4 } from "gl-matrix";
import assert from "node:assert/strict";
import fs from "node:fs";
const io = new NodeIO();
export const props = {
  sofa: ["db5d"],
  bed: ["352f8"],
  chair: ["6e35f"],
  shelves: ["8df6a"],
  desk: ["9bca7"],
  plant: ["1ab9"],
  cooler: ["54c589"],
  scooter: ["2205"],
  sedan: ["20f9a", (_, i) => i >= 42 && i <= 48],
  market: ["15db5"],
  bowl: ["98624", (m) => m.startsWith("bowl_food")],
  treehouse: ["98624", (m) => m.startsWith("cat_tree")],
  kibble: ["a6aa2"],
};
const path = (key) => "assets/processed/" + key + ".glb";
export async function furnishings() {
  const dims = {};
  await MeshoptSimplifier.ready;
  for (const [key, [id, keep]] of Object.entries(props)) {
    const doc = await io.read("assets/source/" + id + ".glb"),
      root = doc.getRoot();
    if (keep)
      root
        .listNodes()
        .filter((n) => n.getMesh())
        .forEach((n, i) => {
          if (!keep(n.getMesh().getName(), i)) n.setMesh(null);
        });
    await doc.transform(prune(), dedup(), flatten(), join(), prune());
    if (["scooter", "market", "shelves"].includes(key))
      await doc.transform(
        simplify({
          simplifier: MeshoptSimplifier,
          ratio: key === "scooter" ? 0.23 : 0.55,
          error: 0.003,
        }),
      );
    if (key === "kibble")
      assert(
        root.listMeshes()[0].listPrimitives()[0].getAttribute("TEXCOORD_0"),
      );
    const { min, max } = getBounds(root.listScenes()[0]);
    const span = max.map((v, i) => v - min[i]);
    const size = Math.max(...span);
    dims[key] = span.map((v) => v / size);
    const matrix = mat4.fromScaling(
      [],
      span.map(() => 1 / size),
    );
    mat4.translate(matrix, matrix, [
      -(min[0] + max[0]) / 2,
      -min[1],
      -(min[2] + max[2]) / 2,
    ]);
    // Bake the artist's node transforms before fitting to the collider footprint.
    for (const node of root.listNodes().filter((n) => n.getMesh())) {
      const mesh = node.getMesh();
      transformMesh(mesh, mat4.multiply([], matrix, node.getWorldMatrix()));
      node.setMatrix(mat4.create());
    }
    if (key === "kibble") {
      // Use only the silhouette and provide original store packaging in game.
      for (const m of root.listMaterials())
        m.setBaseColorTexture(null)
          .setNormalTexture(null)
          .setMetallicRoughnessTexture(null)
          .setMetallicFactor(0);
      for (const m of root.listMeshes())
        for (const p of m.listPrimitives()) {
          const xyz = p.getAttribute("POSITION"),
            uv = p.getAttribute("TEXCOORD_0");
          for (let i = 0; i < xyz.getCount(); i++) {
            const [x, y] = xyz.getElement(i, []);
            uv.setElement(i, [x / dims[key][0] + 0.5, 1 - y / dims[key][1]]);
          }
        }
      await doc.transform(prune({ keepAttributes: true }));
    }
    for (const tex of root.listTextures()) {
      const size = ["market", "sofa", "desk"].includes(key) ? 1024 : 512;
      const image = sharp(tex.getImage()).resize({
        width: size,
        height: size,
        fit: "inside",
        withoutEnlargement: true,
      });
      const alpha = (await image.metadata()).hasAlpha && key === "plant";
      tex
        .setMimeType(alpha ? "image/png" : "image/jpeg")
        .setImage(
          await (
            alpha ? image.png({ palette: true }) : image.jpeg({ quality: 86 })
          ).toBuffer(),
        );
    }
    await io.write(path(key), doc);
  }
  fs.writeFileSync(
    "packages/content/dimensions.json",
    JSON.stringify(dims, null, 2),
  );
}
export async function validateProps() {
  const dims = JSON.parse(fs.readFileSync("packages/content/dimensions.json"));
  for (const key of Object.keys(props)) {
    assert.equal(Math.max(...dims[key]), 1);
    const root = (await io.read(path(key))).getRoot();
    if (key === "kibble")
      assert(
        root.listMeshes()[0].listPrimitives()[0].getAttribute("TEXCOORD_0"),
      );
    const { min, max } = getBounds(root.listScenes()[0]);
    for (let i = 0; i < 3; i++) {
      assert(Math.abs(max[i] - min[i] - dims[key][i]) < 0.001, key);
      assert(Math.abs(min[i] + (i === 1 ? 0 : dims[key][i] / 2)) < 0.001, key);
    }
  }
}
