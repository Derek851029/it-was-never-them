import { quat } from "gl-matrix";
import { bags } from "./bags.mjs";
import { NodeIO } from "@gltf-transform/core";
import { prune, dedup, cloneDocument } from "@gltf-transform/functions";
import sharp from "sharp";
import { validateRig } from "./imports.mjs";
import assert from "node:assert/strict";

const io = new NodeIO();
const bone = (n) => n.getName().replace(/_\d+$/, "");
// Preserve each rig's bind space. Use authored locomotion wherever available.
// The three Mixamo donors share local joint axes, but differ in hip height,
// A/T stance and numeric suffixes. Blender rigs have Z-up hip translations.
export const residents = [
  { id: "f465", sources: ["f465", "0cb49"], unit: 1, clips: [0, 1, 1] },
  {
    id: "8ec8f8",
    sources: ["8ec8f8", "f465", "0cb49"],
    unit: 1,
    clips: [1, 0, 2],
  },
  {
    id: "b6f674",
    sources: ["b6f674"],
    unit: 100,
    clips: ["Rig|walk", "Rig|idle", "Rig|idle"],
  },
  {
    id: "caac59",
    sources: ["caac59"],
    unit: 95,
    clips: ["Rig|man_walk_in_place", "Rig|man_idle", "Rig|man_idle"],
  },
  { id: "8be2aa", sources: ["8be2aa", "0cb49"], unit: 49.45, clips: [0, 1, 1] },
  {
    id: "9075b0",
    sources: ["9075b0", "0cb49"],
    unit: 1,
    clips: ["Armature|Walk", 1, 1],
  },
];
function retarget(doc, library, def) {
  const r = doc.getRoot(),
    buffer = r.listBuffers()[0];
  const targets = new Map(
    r
      .listSkins()[0]
      .listJoints()
      .map((n) => [bone(n), n]),
  );
  for (const anim of r.listAnimations()) {
    for (const c of anim.listChannels()) c.dispose();
    for (const s of anim.listSamplers()) s.dispose();
    anim.dispose();
  }
  for (const [index, name] of ["Walk", "Idle", "Talk"].entries()) {
    const key = def.clips[index],
      native = typeof key === "string";
    const donor = library.get(native ? def.id : def.sources[key]).getRoot();
    const src = native
      ? donor.listAnimations().find((a) => a.getName() === key)
      : donor.listAnimations()[0];
    const clip = doc.createAnimation(name);
    const duration = Math.max(
      ...src.listSamplers().map((s) => s.getInput().getMax([])[0]),
    );
    for (const c of src.listChannels()) {
      const role = bone(c.getTargetNode()),
        target = targets.get(role),
        path = c.getTargetPath();
      if (
        !target ||
        path === "scale" ||
        (path === "translation" && !/Hips$/.test(role) && !native)
      )
        continue;
      const base = c.getSampler(),
        input = base.getInput(),
        output = base.getOutput();
      const copy = (a, arr) =>
        doc
          .createAccessor()
          .setBuffer(buffer)
          .setType(a.getType())
          .setArray(arr);
      const data = output.getArray().slice(),
        size = output.getElementSize();
      if (path === "translation" && role === "mixamorig:Hips") {
        const rise =
          target.getTranslation()[1] / c.getTargetNode().getTranslation()[1];
        const start = data.slice(0, 3),
          last = data.slice(-3);
        for (let j = 0; j < data.length; j += 3) {
          const t = input.getScalar(j / 3) / duration;
          if (!index)
            for (const k of [0, 2]) data[j + k] -= t * (last[k] - start[k]);
          data[j + 1] *= rise;
        }
      }
      if (index === 1 && key === 1) {
        for (let k = size; k < data.length; k++)
          data[k] = data[k % size] + (data[k] - data[k % size]) * 0.16;
      }
      if (path === "rotation")
        for (let j = 0; j < data.length; j += 4) {
          const n = Math.hypot(...data.subarray(j, j + 4));
          for (let k = 0; k < 4; k++) data[j + k] /= n;
        }
      if (
        def.id === "8ec8f8" &&
        index === 2 &&
        path === "rotation" &&
        /Shoulder$|Arm$|Hand$/.test(role)
      ) {
        // His raised clavicles and bent elbows differ from the talk donor.
        // Retain a native upper-arm stance and blend in the hand gestures.
        const neutral = library
          .get(def.id)
          .getRoot()
          .listAnimations()[0]
          .listChannels()
          .find(
            (c) =>
              bone(c.getTargetNode()) === role &&
              c.getTargetPath() === "rotation",
          )
          ?.getSampler()
          .getOutput()
          .getElement(0, []);
        if (neutral)
          for (let k = 0; k < data.length; k += 4) {
            const value = data.subarray(k, k + 4);
            quat.slerp(
              value,
              neutral,
              value,
              role.endsWith("Hand") ? 0.69 : 0.33,
            );
          }
      }
      const hold = input.getCount() === 1;
      const sampler = doc
        .createAnimationSampler()
        .setInput(
          copy(
            input,
            hold ? new Float32Array([0, duration]) : input.getArray(),
          ),
        )
        .setOutput(
          copy(output, hold ? new Float32Array([...data, ...data]) : data),
        );
      clip
        .addSampler(sampler)
        .addChannel(
          doc
            .createAnimationChannel()
            .setSampler(sampler)
            .setTargetNode(target)
            .setTargetPath(path),
        );
    }
  }
}
async function workwear(doc) {
  // The construction worker archive contains UVs but no bitmaps. Repaint by
  // garment including reflective bands, soles and the helmet brim.
  const root = doc.getRoot();
  const tex = doc
    .createTexture("weave")
    .setMimeType("image/png")
    .setImage(
      await sharp(
        Buffer.from(
          Array.from(
            { length: 64 * 64 * 3 },
            (_, j) =>
              231 + ((Math.floor(j / 3) % 2) + (Math.floor(j / 192) % 2)) * 12,
          ),
        ),
        { raw: { width: 64, height: 64, channels: 3 } },
      )
        .png()
        .toBuffer(),
    );
  for (const m of root.listMaterials()) m.setBaseColorTexture(tex);
  for (const [part, m] of root.listMeshes().entries())
    for (const p of m.listPrimitives()) {
      const a = p.getAttribute("POSITION"),
        colors = [];
      for (let k = 0; k < a.getCount(); k++) {
        const [x, y, z] = a.getElement(k, []);
        const tape =
          Math.abs(y - 107) < 2.4 ||
          (Math.abs(Math.abs(x) - 12) < 2.7 && y > 110 && Math.abs(z) > 6);
        const color = [
          [0.062, 0.042, 0.028],
          [0.065, 0.091, 0.127],
          [0.58, 0.313, 0.178],
          tape
            ? [0.9, 0.91, 0.73]
            : y < 150 && Math.abs(x) < 24
              ? [0.91, 0.238, 0.034]
              : [0.062, 0.14, 0.213],
          [0.95, 0.51, 0.037],
          [0.082, 0.047, 0.025],
          [0.082, 0.047, 0.028],
        ][part];
        colors.push(...color);
      }
      p.setAttribute(
        "COLOR_0",
        doc
          .createAccessor()
          .setBuffer(root.listBuffers()[0])
          .setType("VEC3")
          .setArray(new Float32Array(colors)),
      );
    }
}
export async function people() {
  const library = new Map();
  for (const id of new Set(residents.flatMap((d) => d.sources)))
    library.set(id, await io.read("assets/source/" + id + ".glb"));
  for (const [i, def] of residents.entries()) {
    const doc = cloneDocument(library.get(def.id)),
      root = doc.getRoot();
    retarget(doc, library, def);
    if (def.id === "9075b0") await workwear(doc);
    if (def.id === "8be2aa") {
      // All seven UV islands lie on the opaque lower half of this atlas.
      // BLEND would draw the braid and the far side through the face.
      for (const mesh of root.listMeshes())
        for (const p of mesh.listPrimitives())
          assert(p.getAttribute("TEXCOORD_0").getMin([])[1] > 0.5);
      for (const mat of root.listMaterials()) mat.setAlphaMode("OPAQUE");
    }
    for (const m of root.listMaterials())
      m.setMetallicFactor(0).setRoughnessFactor(0.79);
    for (const t of root.listTextures()) {
      const size = i === 1 ? 768 : 1024;
      const img = sharp(t.getImage()).resize({
        width: size,
        height: size,
        fit: "inside",
        withoutEnlargement: true,
      });
      t.setImage(await img.jpeg({ quality: 89 }).toBuffer()).setMimeType(
        "image/jpeg",
      );
    }
    await bags(doc, i);
    const scene = root.listScenes()[0],
      wrapper = doc
        .createNode("centimetres")
        .setScale([def.unit, def.unit, def.unit]);
    for (const node of scene.listChildren()) wrapper.addChild(node);
    scene.addChild(wrapper);
    await doc.transform(prune(), dedup());
    await io.write("assets/processed/resident" + i + ".glb", doc);
  }
}
export async function validatePeople() {
  for (const i of residents.keys()) {
    const r = (
      await io.read("assets/processed/resident" + i + ".glb")
    ).getRoot();
    const head = r
      .listSkins()[0]
      .listJoints()
      .find((j) => /^(mixamorig:)?Head$/.test(bone(j)));
    assert(head);
    validateRig(r, { head: head.getName() }, ["Walk", "Idle", "Talk"]);
  }
}
