import { Document, NodeIO } from "@gltf-transform/core";
import { simplify, weld, prune } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { vec3 } from "gl-matrix";
import sharp from "sharp";
import { rig } from "./motion.mjs";
const io = new NodeIO();
export const heights = [0.83, 0.66, 0.73, 0.49, 0.49, 0.76, 0.83, 0.79, 0.36];
export const source = (i) =>
  i === 8 ? "0ab14" : [0, 4, 7].includes(i) ? "6ff3" : "9abf";
const smooth = (x, a, b) => {
  const v = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return v * v * (3 - 2 * v);
};
// Coordinates below are rest-space landmarks in each source's native units.
// Rebind after sculpting so short legs and different muzzles rotate about
// the new landmarks. The original UV seams and facial topology are retained.
function shape(i, part, X, Y, Z) {
  if (i === 8) {
    if (part === 0) {
      const dx = X - 3.699,
        dz = Z - 2.06;
      return [
        (0.433 * dx - 0.901 * dz) * 96,
        409 + (Y - 4.291) * 96,
        370 + (0.901 * dx + 0.433 * dz) * 96,
      ].map((v) => v / 481);
    }
    return [
      (0.433 * X - 0.901 * (Z + 15) - 9.2) / 481,
      (15.21 - Y) / 481,
      (-0.901 * X - 0.433 * (Z + 15)) / 481,
    ];
  }
  if (source(i) === "6ff3") {
    const x = X / 33,
      y = Z / 33,
      z = (4.4 - Y) / 33;
    const head = smooth(z, 0.34, 0.62) * smooth(y, 0.32, 0.63),
      ear = smooth(Math.abs(x), 0.14, 0.24) * head;
    const poodle = i === 4,
      gold = i === 0;
    const leg = smooth(y, 0.51, 0.15);
    if (part === 0)
      return [
        (x - Math.sign(x) * 0.086) * 0.83 + Math.sign(x) * 0.086,
        (y - 0.82) * 0.83 + 0.82,
        z - 0.012,
      ].map(
        (v, j) =>
          v * [poodle ? 0.81 : gold ? 0.9 : 0.95, 1, poodle ? 0.86 : 0.945][j] +
          [
            0,
            gold ? 0.017 : poodle ? 0.02 : 0,
            (z - 0.55) * (gold ? 0.17 : poodle ? 0.24 : 0.04),
          ][j],
      );
    if (poodle) {
      const crest = smooth(y, 0.82, 0.99),
        pom = smooth(Math.abs(y - 0.15), 0.13, 0.042);
      return [
        x * (0.75 + 0.42 * ear + 0.23 * crest + 0.2 * pom),
        y + 0.083 * crest - 0.11 * ear,
        z * 0.84 + 0.21 * head * (z - 0.55) + 0.035 * crest,
      ];
    }
    return [
      x *
        (poodle ? 0.81 : gold ? 0.9 : 0.95) *
        (1 + ear * (poodle ? 0.29 : 0.12) + leg * (poodle ? 0.21 : -0.12)),
      y +
        (poodle ? 0.02 : gold ? 0.017 : 0) * head -
        0.07 * ear +
        (poodle ? 0.058 : 0) * smooth(y, 0.85, 1),
      z * (poodle ? 0.86 : 0.945) +
        head * (z - 0.55) * (gold ? 0.17 : poodle ? 0.24 : 0.04) -
        smooth(-z, 0.54, 0.89) * 0.16,
    ];
  }
  const x = X / 83,
    y = Y / 83,
    z = (Z + 0.1) / 83;
  const corgi = i === 3,
    collie = i === 5,
    husky = i === 6,
    mix = i === 2;
  const tail = smooth(-z, 0.33, 0.49) * smooth(y, 0.36, 0.55);
  const ear = smooth(y, 0.88, 1) * smooth(Math.abs(x), 0.044, 0.1);
  const snout = smooth(z, 0.58, 0.74);
  const chest = smooth(y, 0.29, 0.55) * (1 - smooth(y, 0.75, 0.9));
  const length = corgi ? 1.42 : mix ? 1.06 : 1;
  const curl = i === 1 ? 1 : husky ? 0.75 : mix ? 0.48 : 0;
  const t = Math.max(0, (-z - 0.32) * 4.7);
  return [
    x *
      (corgi ? 1.26 : mix ? 0.84 : 1) *
      (1 +
        ear * (collie ? 0.26 : corgi ? 0.18 : 0) +
        chest * (husky ? 0.098 : collie ? 0.065 : 0)),
    y +
      (corgi ? -0.185 * smooth(y, 0, 0.42) + 0.18 * smooth(y, 0.42, 1) : 0) +
      ear * (corgi ? 0.067 : collie ? -0.065 : mix ? 0.045 : 0) +
      tail * (curl * 0.3 * Math.sin(t * 1.37) - (collie ? 0.35 : 0) * t * 0.6),
    z * length +
      snout * (mix ? 0.08 : collie ? 0.07 : husky ? 0.04 : 0) +
      tail *
        (curl * 0.34 * t * t * 0.56 -
          (collie ? 0.15 : 0) +
          (corgi ? 0.26 : 0)) +
      ear * (collie ? 0.07 : 0),
  ];
}
function pigment(i, x, y, z) {
  const a = Math.abs(x);
  if (i === 5 || i === 6) {
    const blaze = smooth(a, 0.047, 0.009) * smooth(z, 0.36, 0.59);
    const bib = (1 - smooth(y, 0.46, 0.68)) * smooth(z, 0.06, 0.29);
    const collar = i === 5 ? smooth(Math.abs(z - 0.228), 0.142, 0.068) : 0;
    const mask =
      i === 6
        ? smooth(z, 0.5, 0.64) *
          smooth(y, 0.92, 0.83) *
          (1 -
            smooth(Math.abs(a - 0.077), 0.021, 0.043) *
              smooth(Math.abs(y - 0.84), 0.018, 0.05))
        : 0;
    const pale = Math.max(
      mask,
      blaze,
      bib,
      collar,
      smooth(y, 0.29, 0.16),
      smooth(z, 0.677, 0.746),
      smooth(-z, 0.69, 0.76),
    );
    const v = (i === 5 ? 0.035 : 0.16) + pale * 1.32;
    return [v * 0.91, v, v * 1.1];
  }
  return [
    [1, 0.86, 0.72],
    [1, 0.92, 0.84],
    [0.54, 0.39, 0.27],
    [1.08, 0.91, 0.79],
    [0.55, 0.28, 0.18],
    [],
    [],
    [0.34, 0.2, 0.14],
    [1, 1, 1],
  ][i];
}
function smoothNormals(P, I) {
  const out = new Float32Array(P.length);
  for (let j = 0; j < I.length; j += 3) {
    const ids = [I[j], I[j + 1], I[j + 2]],
      [a, b, c] = ids.map((k) => P.slice(k * 3, k * 3 + 3));
    const n = vec3.cross([], vec3.sub([], b, a), vec3.sub([], c, a));
    for (const v of ids) for (let k = 0; k < 3; k++) out[v * 3 + k] += n[k];
  }
  for (let j = 0; j < out.length; j += 3) {
    const n = out.subarray(j, j + 3);
    vec3.normalize(n, n);
  }
  return out;
}
export async function buildPet(i) {
  const id = source(i),
    src = (await io.read("assets/source/" + id + ".glb")).getRoot();
  const doc = new Document(),
    buf = doc.createBuffer(),
    scene = doc.createScene(),
    h = heights[i];
  const acc = (type, data, T = Float32Array) =>
    doc.createAccessor().setBuffer(buf).setType(type).setArray(new T(data));
  const cat = i === 8,
    retriever = id === "6ff3",
    f = i === 3 ? 1.42 : 1;
  const front = cat ? 0.41 : retriever ? 0.35 : 0.29 * f,
    rear = cat ? -0.417 : retriever ? -0.407 : -0.334 * f;
  const neck = cat ? 0.36 : retriever ? 0.35 : 0.27 * f,
    head = cat ? 0.59 : retriever ? 0.55 : 0.445 * f,
    tail = cat ? -0.39 : retriever ? -0.45 : -0.315 * f;
  const { skin } = rig(doc, acc, h, front, rear, neck, head, tail, i);
  const parts = cat ? [1, 0] : retriever ? [2, 0] : [0];
  for (const part of parts) {
    const original = src.listMeshes()[part].listPrimitives()[0],
      pos = original.getAttribute("POSITION");
    const P = [],
      J = [],
      W = [],
      C = [],
      D = [],
      uv = original.getAttribute("TEXCOORD_0").getArray();
    const eyes = parts.length > 1 && part === 0;
    const material = doc
      .createMaterial(eyes ? "iris" : "coat")
      .setMetallicFactor(0)
      .setRoughnessFactor(eyes ? 0.16 : 0.82)
      .setDoubleSided(true);
    const tex = original.getMaterial().getBaseColorTexture();
    let pixels = await sharp(tex.getImage())
      .resize(1024)
      .removeAlpha()
      .raw()
      .toBuffer();
    if (i === 6 || i === 5 || i === 2) {
      for (let j = 0; j < pixels.length; j += 3) {
        const r = pixels[j],
          g = pixels[j + 1],
          b = pixels[j + 2];
        if (r > g && g > b) {
          const l = Math.min(255, g * 1.32);
          pixels[j] = l;
          pixels[j + 1] = l;
          pixels[j + 2] = l;
        }
      }
    }
    const image = await sharp(pixels, {
      raw: { width: 1024, height: 1024, channels: 3 },
    })
      .jpeg({ quality: 94 })
      .toBuffer();
    material.setBaseColorTexture(
      doc.createTexture("albedo").setImage(image).setMimeType("image/jpeg"),
    );
    if (!eyes && id === "9abf") {
      const mask = Buffer.alloc(256 * 256 * 3);
      for (let k = 0; k < 256 * 256; k++)
        if (Math.hypot((k % 256) - 52, Math.floor(k / 256) - 22) < 6)
          mask.fill(255, k * 3, k * 3 + 3);
      material
        .setEmissiveTexture(
          doc
            .createTexture("iris mask")
            .setImage(
              await sharp(mask, {
                raw: { width: 256, height: 256, channels: 3 },
              })
                .png()
                .toBuffer(),
            )
            .setMimeType("image/png"),
        )
        .setEmissiveFactor([0.001, 0.001, 0.001]);
    }
    for (let k = 0; k < pos.getCount(); k++) {
      const [x, y, z] = shape(i, part, ...pos.getElement(k, []));
      P.push(x * h, y * h, z * h);
      C.push(...(eyes ? [1, 1, 1] : pigment(i, x, y, z)));
      const back = z < 0,
        side = x < 0 ? 0 : 1,
        leg = 8 + (Number(back) * 2 + side) * 3;
      const caudal =
        smooth(-z, -tail + 0.038, -tail + 0.185) *
        (cat
          ? Math.max(smooth(y, 0.09, 0.21), smooth(-z, 0.5, 0.64))
          : i === 5
            ? Math.max(
                smooth(y, 0.36, 0.53),
                smooth(-z, 0.5, 0.61) * smooth(Math.abs(x), 0.135, 0.066),
              )
            : smooth(y, 0.36, 0.53));
      const lower = smooth(y, 0.395, 0.21),
        paw = i === 3 ? smooth(y, 0.234, 0.109) : smooth(y, 0.12, 0.052);
      const limb =
        (1 - caudal) *
        smooth(y, 0.59, 0.27) *
        smooth(Math.abs(z), 0.045, i === 3 ? 0.192 : 0.22) *
        (1 - smooth(y, 0.13, 0.28) * smooth(Math.abs(x), 0.087, 0.024));
      const skull = eyes
        ? 1
        : smooth(z, neck - 0.05, head + 0.06) * smooth(y, 0.45, 0.65);
      const chin =
        !retriever && !cat
          ? smooth(z, 0.54 * f, 0.65 * f) * smooth(y, 0.777, 0.733)
          : 0;
      const ear = smooth(y, 0.89, 0.98);
      const stem = smooth(z, neck - 0.17, neck + 0.105) * smooth(y, 0.34, 0.61);
      const end = smooth(-z, -tail + 0.09, -tail + 0.24);
      const weights = [
        [0, (1 - stem) * (1 - skull) * (1 - limb) * (1 - caudal)],
        [1, stem * (1 - skull) * (1 - limb)],
        [2, skull * (1 - ear) * (1 - chin)],
        [3, skull * chin],
        [4, caudal * (1 - end)],
        [5, caudal * end],
        [6 + side, ear * skull],
        [leg, limb * (1 - lower)],
        [leg + 1, limb * lower * (1 - paw)],
        [leg + 2, limb * paw],
      ]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
      const sum = weights.reduce((a, b) => a + b[1], 0);
      for (const [joint, w] of weights) {
        J.push(joint);
        W.push(w / sum);
      }
      const rib = smooth(y, 0.29, 0.61) * smooth(Math.abs(z), 0.36, 0.08);
      D.push(
        h * (x * 0.49 * rib + 0.074 * skull + 0.034 * limb * Math.sin(y * 8)),
        h * (0.31 * skull + 0.14 * rib - 0.139 * chin),
        h * (0.17 * skull + 0.095 * limb * Math.sin(y * 9)),
      );
    }
    const mesh = doc
      .createMesh()
      .setWeights([0])
      .addPrimitive(
        doc
          .createPrimitive()
          .setMaterial(material)
          .setIndices(
            acc("SCALAR", original.getIndices().getArray(), Uint16Array),
          )
          .setAttribute(
            "NORMAL",
            acc("VEC3", smoothNormals(P, original.getIndices().getArray())),
          )
          .setAttribute("POSITION", acc("VEC3", P))
          .setAttribute("COLOR_0", acc("VEC3", C))
          .setAttribute("TEXCOORD_0", acc("VEC2", uv))
          .setAttribute("WEIGHTS_0", acc("VEC4", W))
          .setAttribute("JOINTS_0", acc("VEC4", J, Uint16Array))
          .addTarget(
            doc
              .createPrimitiveTarget()
              .setAttribute("POSITION", acc("VEC3", D)),
          ),
      );
    scene.addChild(
      doc
        .createNode(eyes ? "iris" : "coat")
        .setMesh(mesh)
        .setSkin(skin),
    );
  }
  await doc.transform(weld(), prune());
  return doc;
}
export async function lowDetail(doc) {
  await MeshoptSimplifier.ready;
  await doc.transform(
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.29, error: 0.008 }),
  );
  for (const tex of doc.getRoot().listTextures())
    if (tex.getMimeType() === "image/jpeg")
      tex.setImage(await sharp(tex.getImage()).resize(256).jpeg().toBuffer());
}
