import { Document, NodeIO } from "@gltf-transform/core";
import { simplify, weld, prune } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { vec3 } from "gl-matrix";
import sharp from "sharp";
import { rig } from "./motion.mjs";
const io = new NodeIO();
import { anatomy, smooth, sculpt } from "./anatomy.mjs";
import { groom } from "./groom.mjs";
// Orbital centres in each sculpt's normalized bind space. Both the iris
// and the eyelid must close on the same crease in either level of detail.
const orbits = [
  [0.066, 0.858, 0.804],
  [0.064, 0.85, 0.64],
  [0.053, 0.906, 0.715],
  [0.08, 0.841, 0.856],
  [0.062, 0.883, 0.708],
  [0.061, 0.884, 0.729],
  [0.07, 0.86, 0.716],
  [0.094, 0.839, 0.737],
  [0.063, 0.815, 0.781],
];
function blink(i, P, h, eyes) {
  const [dx, dy, dz] = orbits[i],
    result = new Float32Array(P.length);
  for (let j = 0; j < P.length; j += 3) {
    const ax = Math.abs(P[j] / h) - dx,
      ay = P[j + 1] / h - dy,
      az = P[j + 2] / h - dz;
    const influence = eyes
      ? 1
      : smooth(Math.hypot(ax / 0.06, ay / 0.058, az / 0.078), 1, 0.38);
    result[j + 1] = h * (-ay + ax * 0.09 - 0.003) * influence * 0.98;
    result[j + 2] = -h * influence * (eyes ? 0.014 : 0.003);
  }
  return result;
}
export const source = (i) => anatomy[i].source;
function pigment(i, x, y, z, sourcePoint) {
  if (i === 5 || i === 6) {
    // Paint on the undeformed face, so the mask follows the orbital ridge,
    // not a plane through the nose. Leave a narrow white blaze on the collie.
    const [sx, sy, sz] = sourcePoint.map((v) => v / 83);
    const cheek = Math.abs(sx);
    const crown = smooth(sy, 0.77, 0.91);
    const blaze =
      smooth(cheek, (i === 5 ? 0.055 : 0.035) - crown * 0.022, 0.004) *
      smooth(sz, 0.394, 0.54) *
      smooth(sy, 0.966, 0.89);
    const bib = smooth(y, 0.68, 0.46) * smooth(z, 0.06, 0.29);
    const collar = i === 5 ? smooth(Math.abs(z - 0.204), 0.125, 0.055) : 0;
    const orbit = Math.hypot((cheek - 0.066) / 0.059, (sy - 0.838) / 0.026);
    const mask =
      i === 6
        ? smooth(sz, 0.48, 0.606) *
          smooth(sy, 0.91, 0.82) *
          smooth(orbit, 0.55, 1.67)
        : 0;
    const muzzle = smooth(sz, 0.586, 0.659) * smooth(sy, 0.841, 0.775);
    const pale = Math.max(
      mask,
      blaze,
      bib,
      collar,
      smooth(y, 0.29, 0.16),
      muzzle,
      smooth(-z, 0.69, 0.76),
    );
    const v = (i === 5 ? 0.034 : 0.125) + pale * (i === 5 ? 0.99 : 1.12);
    return [v * 0.927, v, v * 1.07];
  }
  if (i === 2) {
    const saddle = smooth(y, 0.404, 0.656) * smooth(z, 0.53, 0.24);
    const mask =
      smooth(sourcePoint[2] / 83, 0.51, 0.695) * smooth(y, 0.99, 0.85);
    const fur = 1 - 0.741 * Math.max(saddle, mask);
    return [0.64 * fur, 0.365 * fur, 0.172 * fur];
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
    h = anatomy[i].scale;
  const acc = (type, data, T = Float32Array) =>
    doc.createAccessor().setBuffer(buf).setType(type).setArray(new T(data));
  const cat = i === 8,
    retriever = id === "6ff3",
    f = i === 3 ? 1.25 : 1;
  const {
    landmarks: { neck, head, tail, shoulder, knee },
    parts,
    roughness,
  } = anatomy[i];
  const { skin } = rig(doc, acc, i);
  for (const part of parts) {
    const base = src.listMeshes()[part].listPrimitives()[0];
    const I = [];
    const P = [],
      J = [],
      W = [],
      C = [],
      D = [],
      uv = [];
    const eyes = parts.length > 1 && part === 0;
    const material = doc
      .createMaterial(eyes ? "iris" : "coat")
      .setMetallicFactor(0)
      .setRoughnessFactor(eyes ? 0.16 : roughness)
      .setDoubleSided(true);
    const tex = base.getMaterial().getBaseColorTexture();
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
    // The retriever is split into the main body and two detail patches.
    // They share the atlas and meet at open edges along the nose and eyelids.
    for (const piece of retriever && !eyes ? [2, 1, 3] : [part]) {
      const original = src.listMeshes()[piece].listPrimitives()[0],
        pos = original.getAttribute("POSITION"),
        start = P.length / 3;
      for (const index of original.getIndices().getArray())
        I.push(start + index);
      uv.push(...original.getAttribute("TEXCOORD_0").getArray());
      for (let k = 0; k < pos.getCount(); k++) {
        const originalJoints = original
          .getAttribute("JOINTS_0")
          ?.getElement(k, []);
        const tailWeight =
          id === "9abf"
            ? original
                .getAttribute("WEIGHTS_0")
                .getElement(k, [])
                .reduce(
                  (s, w, l) =>
                    s +
                    (originalJoints[l] >= 4 && originalJoints[l] <= 11 ? w : 0),
                  0,
                )
            : 0;
        const raw = pos.getElement(k, []);
        let [x, y, z] = sculpt[i](i, part, ...raw, tailWeight);
        // Muzzle taper, stop, cheek width and ribcage profiles. Preserve eye
        // sockets, the paw landmarks and the joins between retriever patches.
        const [dx, dy, dz] = orbits[i],
          cheek =
            smooth(z, dz - 0.26, dz - 0.12) * smooth(y, dy - 0.23, dy - 0.09);
        const bridge = smooth(z, dz + 0.024, dz + 0.14);
        const temple = smooth(Math.abs(x), dx + 0.027, dx + 0.086);
        x *=
          1 +
          cheek *
            ([0.067, 0.12, -0.062, 0.083, -0.112, -0.08, 0.081, 0.146, 0.052][
              i
            ] *
              temple +
              [-0.018, -0.11, -0.076, -0.03, -0.174, -0.126, -0.058, 0.109, 0][
                i
              ] *
                bridge);
        x *=
          1 +
          smooth(Math.abs(z - 0.07), 0.36, 0.1) *
            smooth(y, 0.33, 0.56) *
            [0.038, 0.046, 0.011, 0.068, -0.083, -0.06, 0.064, 0.103, 0][i];
        y +=
          bridge *
          cheek *
          [0.004, 0.006, -0.01, 0, -0.016, 0.005, -0.01, 0.013, 0][i];
        P.push(x * h, y * h, z * h);
        const irisUV =
          id === "9abf" &&
          Math.hypot(
            uv[uv.length - 2] * 256 - 52,
            uv[uv.length - 1] * 256 - 22,
          ) < 6;
        C.push(
          ...(irisUV
            ? i === 6
              ? [0.65, 1.4, 2.1]
              : [1.22, 0.8, 0.54]
            : eyes
              ? retriever
                ? [0.089, 0.067, 0.055]
                : [1, 1, 1]
              : pigment(i, x, y, z, raw)),
        );
        const back = z < 0,
          side = x < 0 ? 0 : 1,
          leg = 8 + (Number(back) * 2 + side) * 3;
        const caudal =
          id === "9abf"
            ? tailWeight
            : smooth(-z, -tail + 0.038, -tail + 0.185) *
              (cat
                ? Math.max(smooth(y, 0.09, 0.21), smooth(-z, 0.5, 0.64))
                : i === 5
                  ? Math.max(
                      smooth(y, 0.36, 0.53),
                      smooth(-z, 0.5, 0.61) * smooth(Math.abs(x), 0.135, 0.066),
                    )
                  : smooth(y, 0.36, 0.53));
        const lower = smooth(y, knee + 0.091, knee - 0.082),
          paw = i === 3 ? smooth(y, 0.223, 0.133) : smooth(y, 0.12, 0.052);
        const limb =
          (1 - caudal) *
          smooth(y, shoulder + 0.015, knee - 0.04) *
          smooth(Math.abs(z), 0.045, i === 3 ? 0.192 : 0.22) *
          (1 -
            smooth(y, cat ? 0.256 : 0.15, cat ? 0.32 : 0.28) *
              smooth(Math.abs(x), cat ? 0.048 : 0.087, 0.024));
        const skull =
          eyes || (cat && z > 0.705 && y > 0.694)
            ? 1
            : smooth(z, neck - 0.05, head + 0.06) * smooth(y, 0.45, 0.65);
        const chin = eyes
          ? 0
          : retriever || cat
            ? smooth(z, dz - 0.04, dz + 0.066) *
              smooth(y, dy - 0.048, dy - 0.106)
            : smooth(z, 0.54 * f, 0.65 * f) * smooth(y, 0.777, 0.733);
        const ear = eyes
          ? 0
          : retriever
            ? smooth(Math.abs(x), 0.122, 0.187) * smooth(z, 0.452, 0.628)
            : smooth(y, 0.88, 0.981) * smooth(Math.abs(x), 0.027, 0.087);
        const spine = smooth(-z, -0.04, 0.24);
        const blade =
          (1 - back) *
          smooth(y, knee + 0.02, shoulder) *
          smooth(0.26 - Math.abs(z - 0.279), 0.04, 0.21);
        const stem =
          smooth(z, neck - 0.17, neck + 0.105) * smooth(y, 0.34, 0.61);
        const trunk = (1 - stem) * (1 - skull) * (1 - limb) * (1 - caudal);
        const end =
          id === "9abf"
            ? smooth(-raw[2] / 83, 0.404, 0.52)
            : smooth(-z, -tail + 0.09, -tail + 0.24);
        const weights = [
          [0, trunk * (1 - spine) * (1 - blade)],
          [20, trunk * spine],
          [21 + side, trunk * blade * (1 - spine)],
          [1, stem * (1 - skull) * (1 - limb) * (1 - caudal)],
          [2, skull * (1 - ear) * (1 - chin) * (1 - caudal)],
          [3, skull * chin],
          [4, caudal * (1 - end)],
          [5, caudal * end],
          [6 + side, ear * skull * (1 - caudal)],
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
          h *
            (x * 0.49 * rib +
              0.074 * skull +
              0.034 * limb * smooth(y, 0.08, 0.27) * Math.sin(y * 8)),
          h * (0.31 * skull + 0.14 * rib - 0.139 * chin),
          h *
            (0.17 * skull +
              0.095 * limb * smooth(y, 0.08, 0.27) * Math.sin(y * 9)),
        );
      }
    }
    const N = [...smoothNormals(P, I)];
    if (!eyes) groom(i, h, { P, N, I, C, J, W, D, uv });
    const mesh = doc
      .createMesh()
      .setWeights([0, 0])
      .addPrimitive(
        doc
          .createPrimitive()
          .setMaterial(material)
          .setIndices(
            acc("SCALAR", I, P.length / 3 > 65535 ? Uint32Array : Uint16Array),
          )
          .setAttribute(
            "NORMAL",
            acc("VEC3", i === 4 ? smoothNormals(P, I) : N),
          )
          .setAttribute("POSITION", acc("VEC3", P))
          .setAttribute("COLOR_0", acc("VEC3", C))
          .setAttribute("TEXCOORD_0", acc("VEC2", uv))
          .setAttribute("WEIGHTS_0", acc("VEC4", W))
          .setAttribute("JOINTS_0", acc("VEC4", J, Uint8Array))
          .addTarget(
            doc
              .createPrimitiveTarget()
              .setAttribute("POSITION", acc("VEC3", D)),
          )
          .addTarget(
            doc
              .createPrimitiveTarget()
              .setAttribute("POSITION", acc("VEC3", blink(i, P, h, eyes))),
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
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.23, error: 0.012 }),
  );
  for (const tex of doc.getRoot().listTextures())
    if (tex.getMimeType() === "image/jpeg")
      tex.setImage(await sharp(tex.getImage()).resize(256).jpeg().toBuffer());
}
