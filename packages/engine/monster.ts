import { Mesh, PBRMaterial, TransformNode, VertexData } from "./babylon";
import { worldMaterial } from "./materials";

// A pair of swept ridges growing through the shoulders. All the spines
// share one draw and move with the thorax on both skeletal LODs.
export function crest(chest: TransformNode, height: number) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const sides = 8;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const start = positions.length / 3;
      const length = (0.68 - i * 0.082) * (sign === 1 ? 1 : 0.87);
      for (let k = 0; k <= 7; k++) {
        const t = k / 7;
        const radius = (0.092 - 0.009 * i) * (1 - t) ** 1.35 + 0.001;
        for (let j = 0; j < sides; j++) {
          const angle = (j * Math.PI * 2) / sides;
          positions.push(
            sign * (0.1 + length * (0.9 * t - 0.3 * t * t)) +
              radius * Math.cos(angle),
            0.055 + length * t,
            0.29 - i * 0.151 - 0.31 * t * t + radius * Math.sin(angle),
          );
          const tip = t ** 4;
          colors.push(
            0.065 + tip * 0.87,
            0.012 + tip * 0.56,
            0.021 + tip * 0.29,
            1,
          );
          if (k < 7) {
            const a = start + k * sides + j,
              b = start + k * sides + ((j + 1) % sides);
            indices.push(a, b, a + sides, b, b + sides, a + sides);
          }
        }
      }
    }
  }
  const mesh = attach(chest, "split crest", positions, colors, indices);
  return (growth: number) => {
    mesh.scaling.set(height, height * growth, height);
    mesh.setEnabled(growth > 0);
  };
}

function attach(
  bone: TransformNode,
  name: string,
  positions: number[],
  colors: number[],
  indices: number[],
) {
  const scene = bone.getScene();
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  data.normals = normals;
  data.applyToMesh(mesh);
  const mat = worldMaterial(new PBRMaterial("keratin", scene));
  mat.roughness = 0.54;
  mat.metallic = 0;
  mat.backFaceCulling = false;
  mesh.material = mat;
  mesh.onDisposeObservable.addOnce(() => mat.dispose());
  mesh.parent = bone;
  mesh.layerMask |= 0x10000000;
  mesh.receiveShadows = true;
  return mesh;
}

// Sculpt the mouth in the head joint's local space. The first three
// rings wrap the muzzle. The inner rings recede behind the teeth.
export function maw(head: TransformNode, height: number) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const sides = 32;
  const rings = [
    [0.58, -0.43, 0.1, 0.022, 0.017],
    [1, -0.095, 0.075, 0.013, 0.01],
    [0.94, 0, 0.19, 0.023, 0.02],
    [0.8, 0.012, 0.37, 0.048, 0.03],
    [0.67, -0.008, 0.09, 0.008, 0.007],
    [0, -0.06, 0.004, 0.001, 0.002],
  ];
  for (const [k, [r, z, red, green, blue]] of rings.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides;
      positions.push(
        0.153 * r * Math.cos(a),
        0.248 * r * Math.sin(a),
        z + r * 0.011 * Math.cos(5 * a),
      );
      colors.push(red, green, blue, 1);
      if (k) {
        const x = (k - 1) * sides + j,
          y = (k - 1) * sides + ((j + 1) % sides);
        indices.push(x, x + sides, y, y, x + sides, y + sides);
      }
    }
  }
  for (let j = 0; j < 22; j++) {
    const a = ((j + 0.4) * Math.PI * 2) / 22;
    const x = 0.122 * Math.cos(a),
      y = 0.2 * Math.sin(a);
    const reach = 0.32 + 0.23 * Math.sin(7 * a) ** 2;
    const tip = positions.length / 3;
    positions.push(x * (1 - reach), y * (1 - reach), 0.049);
    colors.push(1, 0.86, 0.63, 1);
    for (let k = 0; k < 6; k++) {
      const theta = (k * Math.PI) / 3;
      positions.push(
        x + 0.018 * Math.cos(theta),
        y + 0.022 * Math.sin(theta),
        -0.003,
      );
      colors.push(0.63, 0.39, 0.23, 1);
      indices.push(tip, tip + 1 + ((k + 1) % 6), tip + 1 + k);
    }
  }
  const mesh = attach(head, "echo maw", positions, colors, indices);
  return (change: number, growth: number, lunge: number, down: number) => {
    const open = Math.max(0, (growth - 0.34) / 0.66);
    mesh.position.set(
      0.074 * change * height,
      (0.31 * change - 0.25) * height,
      (0.41 + 0.32 * change - 0.23 * down) * height,
    );
    mesh.scaling.set(
      height * open,
      height * open * (0.83 + lunge * 0.26 - 0.68 * down),
      height * open,
    );
    mesh.setEnabled(open > 0);
  };
}
