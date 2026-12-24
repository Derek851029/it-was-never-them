import { worldMaterial } from "./materials";
import {
  DynamicTexture,
  Matrix,
  Mesh,
  PBRMaterial,
  Quaternion,
  Scene,
  TransformNode,
  Vector3,
} from "./babylon";
import dimensions from "../content/dimensions.json";
import type { Library } from "./library";
function packaging(scene: Scene, variant: number) {
  const id = "food" + variant,
    existing = scene.getMaterialByName(id);
  if (existing) return existing;
  const mat = worldMaterial(new PBRMaterial(id, scene));
  const tex = new DynamicTexture(id, { width: 256, height: 384 }, scene, true);
  const c = tex.getContext() as CanvasRenderingContext2D;
  const color = ["#186765", "#a54825", "#45527e", "#986322"][variant];
  c.fillStyle = "#ede2c9";
  c.fillRect(0, 0, 256, 384);
  c.fillStyle = color;
  c.fillRect(0, 8, 256, 112);
  c.fillRect(0, 264, 256, 110);
  c.beginPath();
  c.arc(128, 192, 36, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(76 + i * 34, Math.abs(1.5 - i) * 20 + 129, 13, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = "white";
  c.textAlign = "center";
  c.font = "bold 34px sans-serif";
  c.fillText(
    ["小犬配方", "牧場鮮肉", "海味鮪魚", "鮮雞南瓜"][variant],
    128,
    84,
  );
  c.font = "bold 20px sans-serif";
  c.fillText("霧 港   •   食 研 所", 128, 306);
  c.font = "17px sans-serif";
  c.fillText("2.5 kg    /    No. 0" + (variant + 1), 128, 338);
  tex.update(false);
  mat.albedoTexture = tex;
  mat.roughness = 0.66;
  mat.metallic = 0;
  return mat;
}

export function kit(scene: Scene, library: Library, base: TransformNode) {
  const batches = new Map<string, Matrix[]>();
  function place(
    key: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    const batch = batches.get(key) ?? [];
    // Collider dimensions are upper bounds in the prop local frame. Fit the
    // longest constrained dimension and let the other axes retain their ratio.
    const [sx, sy, sz] =
      dimensions[key.split(":")[0] as keyof typeof dimensions];
    const size = Math.min(w / sx, h / sy, d / sz);
    batch.push(
      Matrix.Compose(
        new Vector3(size, size, size),
        Quaternion.RotationYawPitchRoll(-angle, 0, 0),
        new Vector3(-x, y, z),
      ),
    );
    batches.set(key, batch);
  }
  function mount() {
    if (!batches.size) return;
    const observer = scene.onBeforeRenderObservable.add(() => {
      if (base.isDisposed() || !base.isEnabled()) return;
      for (const [key, instances] of batches) {
        const path = "/" + key.split(":")[0] + ".glb";
        const asset = library.get(path);
        if (!asset) {
          if (library.failed.has(path)) batches.delete(key);
          continue;
        }
        const entries = asset.instantiateModelsToScene(() => key, false, {
          doNotInstantiate: true,
        });
        const group = new TransformNode("fixture", scene);
        group.parent = base;
        library.pin(path, group);
        for (const node of entries.rootNodes) node.parent = group;
        const buffer = new Float32Array(instances.length * 16);
        instances.forEach((v, i) => v.copyToArray(buffer, i * 16));
        for (const m of group.getChildMeshes()) {
          if (!(m instanceof Mesh) || !m.geometry) continue;
          if (key.startsWith("kibble"))
            m.material = packaging(scene, Number(key.split(":")[1]));
          // Babylon stores thin-instance buffers on Geometry. Each chunk and material batch owns its transforms.
          m.makeGeometryUnique();
          m.thinInstanceSetBuffer("matrix", buffer, 16, true);
          m.isPickable = false;
          m.receiveShadows = true;
          m.layerMask |= 0x10000000;
        }
        batches.delete(key);
      }
      if (!batches.size) observer.remove();
    });
    base.onDisposeObservable.addOnce(() => observer.remove());
  }
  return { place, mount };
}
