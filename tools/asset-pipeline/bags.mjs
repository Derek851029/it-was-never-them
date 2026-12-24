import sharp from "sharp";
import { vec3 } from "gl-matrix";
// Rounded canvas luggage built directly in the garment bind space. The body,
// straps, outside pocket and brass fastener share a draw and the chest skin.
export async function bags(doc, base) {
  const r = doc.getRoot(),
    skin = r.listSkins()[0],
    body = r.listNodes().find((n) => n.getSkin());
  const H = [161, 178, 1.88, 1063, 167, 183][base];
  const chest = skin
    .listJoints()
    .findIndex((n) => /^(mixamorig:Spine2|Chest)_/.test(n.getName()));
  if (chest < 0) throw Error("No chest");
  const acc = (type, arr, T = Float32Array) =>
    doc
      .createAccessor()
      .setBuffer(r.listBuffers()[0])
      .setType(type)
      .setArray(new T(arr));
  const weave = await sharp(
    Buffer.from(
      Array.from(
        { length: 32 * 32 * 3 },
        (_, k) => 218 + (((k / 3) | 0) % 3) * 9 + (((k / 96) | 0) % 2) * 14,
      ),
    ),
    { raw: { width: 32, height: 32, channels: 3 } },
  )
    .png()
    .toBuffer();
  const mat = doc
    .createMaterial("canvas")
    .setBaseColorTexture(
      doc.createTexture("woven").setMimeType("image/png").setImage(weave),
    )
    .setRoughnessFactor(0.86)
    .setMetallicFactor(0)
    .setDoubleSided(true);
  for (const pack of [false, true]) {
    const P = [],
      N = [],
      J = [],
      W = [],
      C = [],
      uv = [],
      I = [];
    const edge = [0.034, 0.027, 0.021],
      metal = [0.84, 0.62, 0.26],
      fabric = pack ? [0.035, 0.094, 0.102] : [0.32, 0.132, 0.056];
    function point(x, y, z, n, c) {
      P.push(x * H, y * H, z * H);
      N.push(...n);
      C.push(...c);
      uv.push(x * 25, y * 25);
      J.push(chest, 0, 0, 0);
      W.push(1, 0, 0, 0);
    }
    function quad(k, count) {
      I.push(k, k + count, k + 1, k + 1, k + count, k + count + 1);
    }
    function pouch(x, y, z, w, h, d, color) {
      const count = 20;
      for (const [j, [rise, radius]] of [
        [-0.5, 0.01],
        [-0.493, 0.8],
        [-0.44, 0.976],
        [-0.32, 1],
        [0.32, 1],
        [0.44, 0.96],
        [0.49, 0.8],
        [0.5, 0.01],
      ].entries()) {
        for (let i = 0; i <= count; i++) {
          const a = (i * 2 * Math.PI) / count,
            curve = (v) => Math.sign(v) * Math.sqrt(Math.abs(v)),
            dx = curve(Math.sin(a)),
            dz = curve(Math.cos(a));
          if (j && i) quad(P.length / 3 - count - 2, count + 1);
          point(
            x + (w * radius * dx) / 2,
            y + h * rise,
            z + (d * radius * dz) / 2,
            vec3.normalize([], [dx ** 3, rise ** 7 * 212, dz ** 3]),
            color,
          );
        }
      }
    }
    function strap(path, w) {
      for (const [j, [x, y, z]] of path.entries()) {
        const [px, py] = path[j - 1] ?? path[0],
          [nx, ny] = path[j + 1] ?? path[j];
        const dir = Math.atan2(ny - py, nx - px);
        if (j) quad(P.length / 3 - 2, 2);
        for (const side of [-1, 1])
          point(
            x + Math.sin(dir) * side * w,
            y - Math.cos(dir) * side * w,
            z,
            [0, 0.3, Math.sign(z)],
            edge,
          );
      }
    }
    const y = [0.787, 0.81, 0.802, 0.784, 0.805, 0.815][base];
    if (pack) {
      pouch(0, y - 0.114, -0.104, 0.181, 0.244, 0.094, fabric);
      pouch(0, y - 0.155, -0.158, 0.154, 0.105, 0.038, edge);
      pouch(0, y - 0.122, -0.18, 0.137, 0.006, 0.004, metal);
      for (const side of [-1, 1])
        strap(
          [
            [side * 0.05, y - 0.065, -0.11],
            [side * 0.071, y + 0.009, -0.049],
            [side * 0.07, y + 0.014, 0],
            [side * 0.066, y - 0.03, 0.063],
            [side * 0.06, y - 0.086, 0.089],
            [side * 0.08, y - 0.15, 0.081],
            [side * 0.096, y - 0.214, -0.085],
          ],
          0.013,
        );
    } else {
      pouch(0.081, y - 0.212, 0.081, 0.157, 0.119, 0.052, fabric);
      pouch(0.081, y - 0.194, 0.106, 0.155, 0.067, 0.014, edge);
      pouch(0.081, y - 0.218, 0.116, 0.019, 0.015, 0.004, metal);
      strap(
        [
          [-0.065, y - 0.09, -0.089],
          [-0.071, y + 0.004, -0.042],
          [-0.068, y + 0.014, 0.009],
          [-0.044, y - 0.029, 0.068],
          [0.008, y - 0.09, 0.094],
          [0.079, y - 0.175, 0.096],
        ],
        0.009,
      );
    }
    const mesh = doc.createMesh().addPrimitive(
      doc
        .createPrimitive()
        .setMaterial(mat)
        .setIndices(acc("SCALAR", I, Uint16Array))
        .setAttribute("POSITION", acc("VEC3", P))
        .setAttribute("NORMAL", acc("VEC3", N))
        .setAttribute("COLOR_0", acc("VEC3", C))
        .setAttribute("TEXCOORD_0", acc("VEC2", uv))
        .setAttribute("JOINTS_0", acc("VEC4", J, Uint8Array))
        .setAttribute("WEIGHTS_0", acc("VEC4", W)),
    );
    body.getParentNode().addChild(
      doc
        .createNode(pack ? "daypack" : "satchel")
        .setMesh(mesh)
        .setSkin(skin)
        .setMatrix(body.getMatrix()),
    );
  }
}
