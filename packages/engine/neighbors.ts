import {
  MeshBuilder,
  Scene,
  Color3,
  StandardMaterial,
  Quaternion,
  Matrix,
  Vector3,
} from "./babylon";
import { Game } from "../simulation";
// One articulated instance buffer for each visible neighbor. Joint positions
// are local to the hips and shoulders, so hands and shoes swing in arcs.
function figure(scene: Scene, index: number) {
  const mesh = MeshBuilder.CreateSphere("resident", { segments: 6 }, scene);
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  const material = new StandardMaterial("neighbor", scene);
  material.specularColor = Color3.Black();
  mesh.material = material;
  const skin = ["#d39a76", "#d6a17e", "#c5886a"][index % 3],
    shirt = ["#526b78", "#ca8652", "#547665", "#875069", "#b35e40"][index % 5],
    hair = "#342a2c",
    pants = "#303e50";
  const parts: {
      x: number;
      y: number;
      z: number;
      pivot: number;
      swing: number;
      scale: Vector3;
    }[] = [],
    colors: number[] = [];
  function part(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pivot = 0,
    swing = 0,
  ) {
    parts.push({ x, y, z, pivot, swing, scale: new Vector3(w, h, d) });
    colors.push(...Color3.FromHexString(c).asArray(), 1);
  }
  part(pants, 0, 0.89, 0, 0.4, 0.23, 0.28);
  part(shirt, 0, 1.16, 0, 0.455, 0.68, 0.315);
  part(shirt, 0, 1.34, 0, 0.5, 0.26, 0.31);
  part(skin, 0, 1.49, 0, 0.156, 0.19, 0.15);
  part(skin, 0, 1.654, 0.018, 0.278, 0.349, 0.28);
  part(hair, 0, 1.764, -0.007, 0.31, 0.189, 0.3);
  part(hair, 0, 1.66, -0.077, 0.303, 0.267, 0.166);
  part(skin, 0, 1.63, 0.153, 0.045, 0.063, 0.043);
  part("#91554b", 0, 1.571, 0.138, 0.074, 0.014, 0.013);
  for (const s of [-1, 1]) {
    part(skin, 0.135 * s, 1.638, 0, 0.043, 0.086, 0.081);
    part(hair, 0.056 * s, 1.674, 0.147, 0.023, 0.021, 0.016);
    part(hair, 0.056 * s, 1.707, 0.143, 0.057, 0.012, 0.015);
    part(pants, s * 0.105, 0.617, 0, 0.185, 0.592, 0.22, 0.876, s);
    part(pants, s * 0.112, 0.29, 0, 0.155, 0.512, 0.18, 0.876, s);
    part("#393432", s * 0.115, 0.102, 0.055, 0.184, 0.14, 0.31, 0.876, s);
    part("#ebe3ce", s * 0.115, 0.063, 0.057, 0.186, 0.039, 0.32, 0.876, s);
    part(shirt, s * 0.232, 1.258, 0, 0.156, 0.354, 0.194, 1.36, -s);
    part(skin, s * 0.251, 1.004, 0.022, 0.112, 0.34, 0.115, 1.36, -s);
    part(skin, s * 0.252, 0.834, 0.065, 0.103, 0.14, 0.128, 1.36, -s);
  }
  const matrices = new Float32Array(parts.length * 16),
    q = new Quaternion(),
    offset = new Vector3(),
    out = new Matrix();
  mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
  mesh.thinInstanceSetBuffer("color", new Float32Array(colors), 4, true);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  return (x: number, z: number, yaw: number, t: number, moving: boolean) => {
    mesh.setEnabled(true);
    mesh.position.set(x, moving ? Math.abs(Math.sin(t * 5)) * 0.023 : 0, z);
    mesh.rotation.y = yaw;
    parts.forEach(({ x, y, z, swing, pivot, scale }, i) => {
      const angle = moving ? swing * Math.sin(t * 5) * 0.29 : 0;
      offset.set(
        x,
        pivot + (y - pivot) * Math.cos(angle) - z * Math.sin(angle),
        z * Math.cos(angle) + (y - pivot) * Math.sin(angle),
      );
      Quaternion.RotationYawPitchRollToRef(0, angle, 0, q);
      Matrix.ComposeToRef(scale, q, offset, out);
      out.copyToArray(matrices, i * 16);
    });
    mesh.thinInstanceBufferUpdated("matrix");
    return mesh;
  };
}
export function neighbors(scene: Scene, g: Game) {
  const pool = new Map<
    number,
    {
      draw: ReturnType<typeof figure>;
      last: ReturnType<ReturnType<typeof figure>>;
    }
  >();
  return () => {
    for (const { last } of pool.values()) last.setEnabled(false);
    const slots = new Set<number>();
    for (const { n, x, z, yaw, moving } of g.visiblePeople) {
      let slot = n.id % 5;
      while (slots.has(slot)) slot = (slot + 1) % 5;
      slots.add(slot);
      const draw = pool.get(slot)?.draw ?? figure(scene, slot);
      const last = draw(x, z, yaw, g.time + n.id, moving);
      pool.set(slot, { draw, last });
    }
  };
}
