import { stance } from "./stance";
import { mixer, playback } from "./mixer";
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

export function puppet(
  scene: Scene,
  asset: AssetContainer,
  descriptor: {
    anatomy?: {
      scale: number;
      stride: { walk: number; run: number; runSupport: number };
      coat: string;
    };
    near: { bounds: number[] };
    joints: Record<string, string>;
    clips: Record<string, string>;
  },
  clock = playback(),
) {
  const height = descriptor.anatomy?.scale ?? descriptor.near.bounds[1];
  const root = new TransformNode("animal", scene),
    entries = asset.instantiateModelsToScene((n) => n, true);
  for (const n of entries.rootNodes) n.parent = root;
  const meshes = root.getChildMeshes();
  const bones = Object.fromEntries(
    root.getChildTransformNodes().map((n) => [n.name, n]),
  );
  const stride = descriptor.anatomy?.stride ?? {
    walk: 1.12,
    run: 2.05,
    runSupport: 0.26,
  };
  if (bones.paw0)
    bones.paw0.metadata = {
      pad: descriptor.anatomy?.coat === "breeches" ? 0.044 : 0.056,
    };
  const plant = stance(
    bones,
    clock,
    height,
    descriptor.anatomy?.coat === "tabby",
    stride.runSupport,
  );
  const animation = mixer(entries, clock, descriptor.clips);
  const binding = (role: string, fallback = role) =>
    bones[descriptor.joints[role] ?? fallback];
  for (const mesh of meshes) {
    mesh.receiveShadows = true;
    mesh.layerMask |= 0x10000000;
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
  shadow.scaling.set(height * 1.28, height * 2.24, 1);
  const mat = new PBRMaterial("shade", scene);
  mat.albedoColor = Color3.Black();
  mat.albedoTexture = texture;
  mat.useAlphaFromAlbedoTexture = true;
  mat.alpha = 0.64;
  mat.unlit = true;
  mat.backFaceCulling = false;
  shadow.material = mat;

  return {
    root,
    clock,
    dispose() {
      for (const mesh of meshes) {
        const morph = mesh.morphTargetManager;
        if (morph) {
          mesh.morphTargetManager = null;
          morph.dispose();
        }
        mesh.material?.dispose(false, true);
      }
      entries.dispose();
      mat.dispose(false, true);
      root.dispose();
    },
    pose(
      t: number,
      state: string,
      speed: number,
      look: number,
      change: number,
      odd: number,
      tint: number,
      ground: number,
      surface: (x: number, z: number) => number,
      travel: number,
      turn: number,
    ) {
      const dt = t - clock.last;
      const mobile = travel < 0.98 && dt > 0 && dt <= 0.17;
      const pivot = Math.abs(turn) * height * 0.42;
      const actual = mobile ? (travel + pivot) / dt : speed;
      if (dt > 0)
        clock.speed += (actual - clock.speed) * (1 - Math.exp(-dt / 0.074));
      const fast = clock.speed > 2.05 || (speed > 2 && clock.speed > 1.6),
        locomotion = ["Walk", "Run", "Follow", "追獵", "搜索"].includes(state);
      const clip =
        clock.speed > 0.092 || speed > 0.1
          ? fast
            ? "Run"
            : state === "Follow"
              ? "Follow"
              : "Walk"
          : locomotion
            ? "Idle"
            : state === "撲擊"
              ? "Bark"
              : state;
      animation.sample(
        clip,
        t,
        actual / (height * root.scaling.x * (fast ? stride.run : stride.walk)),
        odd === 2,
      );
      const twist = change * change;
      const offset = (name: string, x: number, y: number, z: number) => {
        const q = binding(
          name,
          name === "mouth" ? "jaw" : name,
        )?.rotationQuaternion;
        if (q) q.multiplyInPlace(Quaternion.FromEulerAngles(x, y, z));
      };
      offset(
        "head",
        odd === 1 ? -0.65 : -0.44 * change,
        look * 0.4 + twist * Math.sin(t * 4) * 0.48,
        odd === 1 ? 1.42 : twist * 1.17,
      );
      offset(
        "neck",
        state === "撲擊" ? -0.6 : -0.23 * change,
        0,
        -0.42 * twist,
      );
      offset("mouth", change * 0.64, 0, 0);
      // Preserve the crooked limb clue. Once transformed, flex a limb
      // only while it is unloaded, leaving the contact side weight bearing.
      const airborne = (i: number) => {
        const run = clip === "Run";
        if (!run && clip !== "Follow" && clip !== "Walk") return 0;
        const phase = (clock.cycle + i * (run ? 0.13 : 0.5)) % 1;
        return (
          Math.sin(
            Math.PI *
              Math.max(
                0,
                (phase - (run ? stride.runSupport + 0.02 : 0.64)) /
                  (run ? 0.98 - stride.runSupport : 0.36),
              ),
          ) **
            2 *
          clock.fade
        );
      };
      offset(
        "lower0",
        odd === 3 ? 0.86 : twist * 0.115 * airborne(0),
        0,
        -twist * 0.104 * airborne(0),
      );
      offset(
        "upper1",
        -0.105 * twist * airborne(1),
        0,
        0.14 * change * airborne(1),
      );
      binding("body", "thorax")?.scaling.set(
        1 + change * 0.07 * Math.sin(t * 8),
        1,
        1,
      );
      for (const m of meshes) {
        if (m.morphTargetManager)
          m.morphTargetManager.getTarget(0).influence = change;
        if (m.material instanceof PBRMaterial) {
          const iris = m.material.emissiveTexture || m.name === "iris";
          const glow = odd === 3 ? 1.2 : twist * 1.7;
          m.material.emissiveColor.set(
            iris ? glow : 0,
            iris ? glow * 0.32 : 0,
            iris ? glow * 0.09 : 0,
          );
          m.material.albedoColor.setAll(tint);
        }
      }
      root.position.y = ground;
      plant(surface, root, odd === 3);
      shadow.position.y = 0.012;
    },
  };
}
