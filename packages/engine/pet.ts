import {
  AssetContainer,
  MeshBuilder,
  TransformNode,
  Quaternion,
  Scene,
  Color3,
  PBRMaterial,
  DynamicTexture,
} from "./babylon";
import { clamp } from "../shared";
export function puppet(scene: Scene, asset?: AssetContainer) {
  const root = new TransformNode("animal", scene),
    entries = asset?.instantiateModelsToScene((n) => n, true);
  if (entries) for (const n of entries.rootNodes) n.parent = root;
  else
    for (const z of [0, 0.32]) {
      const m = MeshBuilder.CreateSphere("fallback", { diameter: 0.4 }, scene);
      m.scaling.z = z ? 1 : 2;
      m.position.set(0, z ? 0.66 : 0.43, z);
      m.parent = root;
    }
  const nodes = Object.fromEntries(
    root.getChildTransformNodes().map((n) => [n.name, n]),
  );
  const coat = root.getChildMeshes().find((m) => m.morphTargetManager);
  const spines = new TransformNode("spines", scene);
  spines.parent = root;
  const bone = new PBRMaterial("ivory", scene);
  bone.albedoColor = new Color3(0.6, 0.49, 0.36);
  bone.metallic = 0.06;
  bone.roughness = 0.7;
  for (let i = 0; i < 12; i++) {
    const thorn = MeshBuilder.CreateCylinder(
      "barb",
      {
        diameterTop: 0,
        diameterBottom: 0.11,
        height: 0.53 + (i % 3) * 0.14,
        tessellation: 6,
      },
      scene,
    );
    thorn.position.set(
      i % 2 ? 0.17 : -0.17,
      0.92,
      Math.floor(i / 2) * 0.15 - 0.4,
    );
    thorn.rotation.z = i % 2 ? -0.55 : 0.55;
    thorn.parent = spines;
    thorn.material = bone;
  }
  const shadow = MeshBuilder.CreateDisc("contact", { radius: 0.37 }, scene);
  shadow.parent = root;
  shadow.rotation.x = Math.PI / 2;
  const texture = new DynamicTexture("soft contact", 64, scene, false);
  const ctx = texture.getContext();
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, "#000");
  fade.addColorStop(1, "#0000");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  shadow.isPickable = false;
  shadow.scaling.y = 1.6;
  const mat = new PBRMaterial("shade", scene);
  mat.albedoColor = Color3.Black();
  mat.albedoTexture = texture;
  mat.useAlphaFromAlbedoTexture = true;
  mat.alpha = 0.64;
  mat.unlit = true;
  mat.backFaceCulling = false;
  shadow.material = mat;
  function rotate(name: string, x: number, y = 0, z = 0) {
    const n = nodes[name];
    if (n)
      n.rotationQuaternion = Quaternion.Slerp(
        n.rotationQuaternion ?? Quaternion.Identity(),
        Quaternion.FromEulerAngles(x, y, z),
        0.27,
      );
  }
  let phase = 0,
    last = 0;
  const height = nodes.body?.position.y ?? 0.45;
  return {
    root,
    entries,
    dispose() {
      // InstantiatedEntries owns nodes, skeletons and clips. Babylon clones the
      // morph manager separately, including a GPU texture per visible animal.
      const morph = coat?.morphTargetManager;
      if (coat && morph) {
        coat.morphTargetManager = null;
        morph.dispose();
      }
      // The instantiated PBR material owns a cloned coat texture.
      coat?.material?.dispose(false, true);
      entries?.dispose();
      bone.dispose();
      mat.dispose();
      texture.dispose();
      root.dispose();
    },
    pose(
      t: number,
      state: string,
      speed: number,
      look = 0,
      change = 0,
      odd = 0,
      tint = 1,
      ground = 0,
    ) {
      spines.setEnabled(change > 0);
      spines.scaling.setAll(change);
      spines.rotation.x = Math.sin(t * 7) * 0.15;
      phase += clamp(t - last, 0, 0.15) * clamp(speed * 4.8, 5, 22);
      last = t;
      const stride = Math.sin(phase) * Math.min(0.57, speed * 0.26);
      const rest = state === "Sleep" || state === "Sit",
        eat = state === "Eat" || state === "Drink";
      const wave = odd === 2 ? 0 : Math.sin(t * 3);
      rotate(
        "body",
        state === "撲擊"
          ? -0.46
          : state === "Sit"
            ? -0.38
            : change * wave * 0.13,
        0,
        state === "Hurt" ? 0.32 : 0,
      );
      rotate(
        "head",
        odd === 1
          ? -0.7
          : eat
            ? 1.12 + wave * 0.13
            : state === "Bark"
              ? -0.58
              : rest
                ? 0.38
                : 0.07 * wave,
        clamp(look, -0.7, 0.7),
        odd === 1 ? 1.2 : state === "Look" ? 0.2 : 0,
      );
      rotate(
        "tail",
        state === "Fear" ? -1 : 0,
        Math.sin(t * (state === "Interact" ? 13 : 5)) * 0.54,
      );
      rotate("left", odd === 3 ? 1.75 : wave * 0.14);
      rotate("right", -wave * 0.16);
      ["frontL", "frontR", "backL", "backR"].forEach((n, i) => {
        const sign = i === 1 || i === 2 ? 1 : -1;
        const bend =
          Math.max(0, sign * Math.cos(phase)) *
          Math.min(0.59, speed * 0.25) *
          (i < 2 ? 1 : -1);
        const folded = rest && (i > 1 || state === "Sleep");
        rotate(
          n,
          folded
            ? i > 1
              ? -0.89
              : -1.4
            : state === "Sit"
              ? 0.38
              : sign * stride - bend * 0.42,
        );
        rotate(
          ["wristL", "wristR", "hockL", "hockR"][i],
          folded ? (i > 1 ? 2.24 : 0.36) : bend,
        );
      });
      if (nodes.body) nodes.body.scaling.y = 1 + wave * 0.017 + change * 0.31;
      if (coat?.morphTargetManager) {
        coat.morphTargetManager.getTarget(0).influence = change;
        if (coat.material instanceof PBRMaterial) {
          coat.material.albedoColor.set(
            tint - change * 0.6,
            tint * (1 - change * 0.92),
            tint * (1 - change * 0.84),
          );
          coat.material.emissiveColor.set(odd === 3 ? 0.48 : 0, 0.01, 0.01);
        }
      }
      const offset =
        state === "Sleep"
          ? Math.max(0, height - 0.19)
          : state === "Sit"
            ? 0.092
            : 0;
      root.position.y = ground - offset * root.scaling.y;
      shadow.position.y = offset + 0.025 / root.scaling.y;
    },
  };
}
