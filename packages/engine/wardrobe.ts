import { Mesh } from "./babylon";
// Colour only identified clothing surfaces. Never write into a template's
// shared Geometry, since another resident can currently be wearing it.
export function dress(mesh: Mesh, style: number) {
  const outfit = Math.floor(style / 6),
    base = style % 6;
  if (["daypack", "satchel"].includes(mesh.name)) {
    mesh.setEnabled(outfit === (mesh.name === "daypack" ? 2 : 1));
    return;
  }
  if ((!outfit && base !== 4) || !mesh.geometry) return;
  const p = mesh.getVerticesData("position");
  if (!p) return;
  const textile = !outfit
    ? [0.123, 0.551, 0.485]
    : outfit === 1
      ? [
          [0.13, 0.38, 0.42],
          [1, 0.46, 0.26],
          [0.15, 0.3, 0.51],
          [0.23, 0.61, 0.66],
          [0.54, 0.16, 0.17],
          [0.22, 0.94, 1.2],
        ][base]
      : [
          [0.66, 0.22, 0.23],
          [0.38, 0.55, 0.91],
          [0.58, 0.38, 0.24],
          [0.37, 0.32, 0.58],
          [0.14, 0.3, 0.53],
          [0.42, 1.8, 0.29],
        ][base];
  const H = [161, 178, 1.88, 1063, 167, 183][base];
  const source = mesh.getVerticesData("color"),
    stride = mesh.getVertexBuffer("color")?.getSize() ?? 4;
  const colors = new Float32Array((4 * p.length) / 3).fill(1);
  for (let i = 0; i < p.length / 3; i++) {
    if (source)
      for (let c = 0; c < 3; c++) colors[4 * i + c] = source[stride * i + c];
    const y = p[3 * i + 1] / H,
      x = Math.abs(p[3 * i] / H);
    const upper =
      base === 0
        ? y > 0.55 && y < 0.79 && x < 0.14
        : base === 1
          ? mesh.name === "Object_7"
          : base === 2
            ? mesh.name === "Object_79" && y > 0.5
            : base === 3
              ? y > 0.49 && y < 0.8 && x < 0.349
              : base === 4
                ? mesh.name === "Object_12"
                : mesh.name === "Object_92";
    const pants =
      base === 0
        ? y < 0.54 && y > 0.082 && x < 0.13
        : base === 1
          ? mesh.name === "Object_10"
          : base === 4
            ? mesh.name === "Object_10"
            : false;
    if (upper || pants)
      for (let c = 0; c < 3; c++)
        colors[i * 4 + c] *= upper
          ? textile[c]
          : (outfit === 1 ? [0.098, 0.146, 0.198] : [0.42, 0.348, 0.317])[c];
  }
  mesh.makeGeometryUnique();
  mesh.setVerticesData("color", colors, false, 4);
}
