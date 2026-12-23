import { coatTexture } from "./coat.mjs";
import { canine, sections } from "./canine.mjs";
import { Document } from "@gltf-transform/core";
export const joints = [
  "body",
  "head",
  "tail",
  "left",
  "right",
  "frontL",
  "frontR",
  "backL",
  "backR",
  "wristL",
  "wristR",
  "hockL",
  "hockR",
];
export const clips = {
  Idle: [1, 0.08],
  Walk: [5, 0.52],
  Run: [5, 0.84],
  Sit: [0, 0.24],
  Sleep: [1, 0.45],
  Eat: [1, 0.99],
  Drink: [1, 0.78],
  Look: [1, 0.32],
  Bark: [1, -0.45],
  Fear: [2, 1],
  Follow: [5, 0.62],
  Interact: [2, -0.8],
  Hurt: [0, -0.3],
};
export function animal(i, low) {
  const doc = new Document(),
    buffer = doc.createBuffer(),
    scene = doc.createScene();
  const acc = (type, data, ArrayType = Float32Array) =>
    doc
      .createAccessor()
      .setBuffer(buffer)
      .setType(type)
      .setArray(new ArrayType(data));
  const fur = [
      "f0b65d",
      "d77230",
      "805943",
      "dc8434",
      "ba7950",
      "29292f",
      "677182",
      "755039",
      "978275",
    ][i],
    cream = "ffefd2",
    black = "211921",
    cat = i === 8,
    h = [0.52, 0.42, 0.48, 0.29, 0.4, 0.5, 0.54, 0.53, 0.28][i],
    size = cat ? 0.64 : i === 4 ? 0.81 : 1;
  const P = [],
    N = [],
    C = [],
    J = [],
    W = [],
    I = [],
    U = [],
    D = [];
  function part(b, x, y, z, w, t, l, c = fur, taper = 0) {
    const base = P.length / 3,
      n = low ? 6 : 10,
      m = n / 2;
    for (let a = 0; a <= m; a++)
      for (let k = 0; k <= n; k++) {
        const u = (k * 2 * Math.PI) / n,
          v = (a * Math.PI) / m,
          X = Math.sin(v) * Math.cos(u),
          Y = Math.cos(v),
          Z = Math.sin(v) * Math.sin(u);
        const f = 1 - taper * Y;
        P.push(
          (x + w * X * f) * size,
          h + (y + t * Y) * size,
          (z + l * Z * f) * size,
        );
        const norm = Math.hypot(X / w, Y / t, Z / l);
        N.push(X / w / norm, Y / t / norm, Z / l / norm);
        U.push(k / n, a / m);
        C.push(...c.match(/../g).map((s) => (parseInt(s, 16) / 255) ** 2.2), 1);
        J.push(b, 0, 0, 0);
        W.push(1, 0, 0, 0);
        D.push(
          X * 0.03,
          (b === 1 ? 0.28 : b === 0 ? 0.13 : 0) + 0.04 * Y,
          b === 1 ? 0.16 : 0,
        );
        if (a < m && k < n) {
          const r = base + a * (n + 1) + k;
          I.push(r, r + 1, r + n + 1, r + 1, r + n + 2, r + n + 1);
        }
      }
  }
  const origins = [
    [0, h, 0],
    [0, h + 0.175 * size, 0.3 * size],
    [0, h + 0.06 * size, -0.35 * size],
  ];
  const loft = sections(low, h, size, { P, N, C, J, W, I, D, U });
  if (!cat) canine(i, low, h, size, fur, cream, black, part, origins, loft);
  else {
    part(0, 0, 0, 0, 0.178, 0.196, 0.455);
    part(0, 0, 0.06, 0.29, 0.18, 0.245, 0.176);
    part(0, 0, 0.161, 0.32, 0.176, 0.04, 0.17, "b44735");
    part(0, 0, 0.14, 0.494, 0.038, 0.045, 0.012, "e9bc66");
    part(1, 0, 0.284, 0.395, 0.225, 0.18, 0.193);
    part(1, 0, 0.22, 0.55, 0.126, 0.1, 0.076, cream);
    part(1, 0, 0.257, 0.62, 0.065, 0.044, 0.037, "b96555");
    for (const s of [-1, 1]) {
      part(1, 0.1 * s, 0.278, 0.512, 0.078, 0.084, 0.064, cream);
      part(1, 0.099 * s, 0.326, 0.553, 0.035, 0.04, 0.028, black);
      part(1, 0.103 * s, 0.34, 0.578, 0.01, 0.011, 0.009, "ffffff");
      part(
        s < 0 ? 3 : 4,
        s * 0.135,
        0.454,
        0.36,
        0.082,
        0.135,
        0.088,
        fur,
        0.82,
      );
      part(
        s < 0 ? 3 : 4,
        s * 0.135,
        0.451,
        0.415,
        0.045,
        0.081,
        0.03,
        "b76e56",
        0.8,
      );
      origins.push([s * 0.14 * size, h + 0.39 * size, 0.36 * size]);
    }
    for (let k = 0; k < 4; k++) {
      const x = k % 2 ? 0.115 : -0.115,
        z = k < 2 ? 0.246 : -0.267,
        b = 5 + k;
      origins.push([x * size, h, z * size]);
      part(b, x, -0.092, z, 0.085, 0.144, 0.108);
      part(
        b,
        x,
        (-h / size) * 0.55,
        z,
        0.057,
        (h / size) * 0.43,
        0.06,
        fur,
        -0.22,
      );
      part(b + 4, x, -h / size + 0.048, z + 0.025, 0.068, 0.048, 0.092);
    }
    for (const [x, , z] of origins.slice(5)) origins.push([x, h * 0.43, z]);
    loft(
      2,
      Array.from({ length: 16 }, (_, k) => {
        const t = k / 15,
          r = k === 15 ? 0.001 : 0.046 - 0.015 * t;
        return [-0.355 - 0.29 * Math.sin(t * 2.05), 0.06 + 0.45 * t, r, r];
      }),
      (_x, _y, _z, k) => (k % 4 === 2 || k >= 13 ? "504037" : fur),
      12,
    );
    for (let k = 0; k < 4; k++)
      part(0, 0, 0.101, k * 0.127 - 0.23, 0.157, 0.109, 0.034, "504037");
  }
  const skin = doc.createSkin(),
    inverse = [];
  const bones = joints.map((name, k) => {
    const bone = doc.createNode(name);
    skin.addJoint(bone);
    const [x, y, z] = origins[k];
    inverse.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1);
    return bone;
  });
  bones.forEach((bone, k) => {
    const parent = k >= 9 ? k - 4 : k === 3 || k === 4 ? 1 : 0;
    bone.setTranslation(
      origins[k].map((v, j) => v - (k ? origins[parent][j] : 0)),
    );
    (k ? bones[parent] : scene).addChild(bone);
  });
  skin.setInverseBindMatrices(acc("MAT4", inverse)).setSkeleton(bones[0]);
  const prim = doc
    .createPrimitive()
    .setIndices(acc("SCALAR", I, Uint16Array))
    .setMaterial(
      doc
        .createMaterial()
        .setBaseColorTexture(
          doc
            .createTexture("undercoat")
            .setImage(coatTexture())
            .setMimeType("image/png"),
        )
        .setMetallicFactor(0)
        .setRoughnessFactor(0.86),
    );
  for (const [name, type, data] of [
    ["POSITION", "VEC3", P],
    ["TEXCOORD_0", "VEC2", U],
    ["NORMAL", "VEC3", N],
    ["COLOR_0", "VEC4", C],
    ["JOINTS_0", "VEC4", J],
    ["WEIGHTS_0", "VEC4", W],
  ])
    prim.setAttribute(
      name,
      acc(type, data, name === "JOINTS_0" ? Uint16Array : Float32Array),
    );
  prim.addTarget(
    doc.createPrimitiveTarget().setAttribute("POSITION", acc("VEC3", D)),
  );
  scene.addChild(
    doc
      .createNode("coat")
      .setSkin(skin)
      .setMesh(doc.createMesh().addPrimitive(prim).setWeights([0])),
  );
  for (const [name, [j, angle]] of Object.entries(clips)) {
    const anim = doc.createAnimation(name),
      sampler = doc
        .createAnimationSampler()
        .setInput(acc("SCALAR", [0, 0.5, 1]))
        .setOutput(
          acc("VEC4", [
            0,
            0,
            0,
            1,
            Math.sin(angle / 2),
            0,
            0,
            Math.cos(angle / 2),
            0,
            0,
            0,
            1,
          ]),
        );
    anim
      .addSampler(sampler)
      .addChannel(
        doc
          .createAnimationChannel()
          .setTargetNode(bones[j])
          .setTargetPath("rotation")
          .setSampler(sampler),
      );
  }
  return doc;
}
