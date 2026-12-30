import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import sources from "./sources.json" with { type: "json" };
const io = new NodeIO();
export async function imports() {
  const credits = [
    "It Was Never Them • 3D assets / 素材署名",
    "Retrieved 2026-12-23. Adapted for this game (scale, materials, texture compression, rigging, animation, LOD, mesh edits).",
    "CC BY 4.0 https://creativecommons.org/licenses/by/4.0/",
    "CC0 https://creativecommons.org/publicdomain/zero/1.0/",
    "",
  ];
  for (const [file, info] of Object.entries(sources)) {
    const path = "assets/source/" + file,
      model = file.endsWith(".glb"),
      target = "assets/processed/" + file;
    let bytes;
    if (fs.existsSync(path)) bytes = fs.readFileSync(path);
    else if (!model && fs.existsSync(target)) bytes = fs.readFileSync(target);
    else {
      const response = await fetch(info.url, {
        signal: AbortSignal.timeout(120000),
      });
      if (!response.ok) throw Error(file + " " + response.status);
      bytes = Buffer.from(await response.arrayBuffer());
    }
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      info.sha256,
      file,
    );
    if (model) {
      assert.equal(bytes.toString("ascii", 0, 4), "glTF");
      const { json } = await io.binaryToJSON(bytes);
      assert.equal(json.asset.extras.source, info.source);
      assert.equal(json.asset.extras.license, info.license);
      assert(info.license.startsWith("CC-BY-4.0"));
    } else {
      assert(
        file.endsWith("hdr")
          ? bytes.toString("ascii", 0, 2) === "\x23?"
          : bytes.readUInt16BE(0) === 0xffd8,
        file,
      );
      fs.writeFileSync(target, bytes);
    }
    fs.writeFileSync(path, bytes);
    credits.push(
      [info.title ?? file, info.author, info.source, info.license].join(" • "),
    );
  }
  credits.push(
    "Bookshelf based on Chocolate Beech Bookshelf (FREE) by Brandon Westlake, https://sketchfab.com/3d-models/chocolate-beech-bookshelf-free-77f811c4953d4d9295c85ce8aa3fee7a (CC BY 4.0).",
    "Cat Food Bag • jku.itch.io • original plastic texture by Julio Sillet 3D Art (https://juliovii.itch.io/plasticpk01, CC BY). Original textures replaced.",
  );
  // Cloudflare serves plain text without a charset. Mark it UTF-8 for direct visits.
  fs.writeFileSync(
    "assets/processed/credits.txt",
    "\uFEFF" + credits.join("\n") + "\n",
  );
}
// Semantic bindings are per asset. An artist may reorder joints or split
// the mesh by material without requiring changes to the runtime.
export function validateRig(root, bindings, mapping) {
  const joints = new Set(root.listSkins().flatMap((s) => s.listJoints()));
  assert(joints.size > 0);
  for (const name of Object.values(bindings))
    assert(
      [...joints].some((n) => n.getName() === name),
      name,
    );
  for (const name of Object.values(mapping)) {
    const clip = root.listAnimations().find((c) => c.getName() === name);
    assert(clip && clip.listChannels().length > 1, name);
    for (const ch of clip.listChannels()) {
      const sampler = ch.getSampler(),
        times = sampler.getInput().getArray();
      assert(
        times.length >= 2 &&
          times.every((t, i) => Number.isFinite(t) && (!i || t > times[i - 1])),
      );
      assert(sampler.getOutput().getArray().every(Number.isFinite));
      assert(ch.getTargetNode());
    }
  }
  for (const n of root.listNodes().filter((n) => n.getSkin() && n.getMesh())) {
    const count = n.getSkin().listJoints().length;
    for (const p of n.getMesh().listPrimitives()) {
      const size = p.getAttribute("POSITION").getCount();
      for (const k of [
        "POSITION",
        "NORMAL",
        "TEXCOORD_0",
        "WEIGHTS_0",
        "JOINTS_0",
      ]) {
        const attr = p.getAttribute(k);
        assert.equal(attr.getCount(), size);
        assert(attr.getArray().every(Number.isFinite));
      }
      const weights = p.getAttribute("WEIGHTS_0");
      for (let i = 0; i < size; i++)
        assert(
          Math.abs(weights.getElement(i, []).reduce((a, b) => a + b, 0) - 1) <
            0.01,
        );
      assert(
        p
          .getAttribute("JOINTS_0")
          .getArray()
          .every((i) => i < count),
      );
      assert(
        p
          .getIndices()
          .getArray()
          .every((i) => i < size),
      );
      assert(p.getMaterial().getBaseColorTexture()?.getImage().length);
    }
  }
}
