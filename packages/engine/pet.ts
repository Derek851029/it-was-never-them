import { ease } from "./fall";
import { worldMaterial } from "./materials";
import { crest, maw } from "./monster";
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
  let grow: ReturnType<typeof crest> | undefined;
  let bite: ReturnType<typeof maw> | undefined;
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
  const mat = worldMaterial(new PBRMaterial("shade", scene));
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
      sniff = false,
      attack = 0,
      ill = 0,
      collapse?: number,
    ) {
      const growth = change * change * (3 - 2 * change);
      if (growth && !grow && bones.thorax) grow = crest(bones.thorax, height);
      const dying = collapse !== undefined;
      const down = dying ? ease((collapse - 0.14) / 0.52) : 0;
      const fade = dying ? ease((collapse - 0.76) / 0.24) : 0;
      grow?.(growth * (1 - down * 0.83));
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
        dying ? "Hurt" : clip,
        t,
        actual / (height * root.scaling.z * (fast ? stride.run : stride.walk)),
        odd === 2,
      );
      const twist = change * change;
      const cat = descriptor.anatomy?.coat === "tabby",
        sleep = state === "Sleep",
        phase = t + 37 * tint;
      const breath =
        odd === 2
          ? 0
          : Math.sin(
              phase * (fast ? 7.4 : sleep ? 1.29 : 2.8) +
                ill * Math.sin(phase * 9),
            );
      const blink = sleep
        ? clock.fade
        : odd || change
          ? 0
          : Math.max(0, 1 - Math.abs((phase % (3.1 + tint)) - 0.144) / 0.115);
      const lunge = attack ? Math.sin(Math.PI * attack) ** 2 : 0;
      if (growth && !bite && bones.head) bite = maw(bones.head, height);
      bite?.(change, growth, lunge, down);
      const track =
        state === "搜索"
          ? 0.44 * Math.sin(t * 3)
          : state === "撤退"
            ? 0.48 * Math.sin(t * 2)
            : 0;
      const ear = Math.pow(Math.max(0, Math.cos(phase * 2.13)), 16);
      const dip = sniff
        ? 0.38 + 0.065 * Math.sin(t * 9)
        : state === "追獵"
          ? 0.13
          : 0;
      const offset = (name: string, x: number, y: number, z: number) => {
        const q = binding(
          name,
          name === "mouth" ? "jaw" : name,
        )?.rotationQuaternion;
        if (q) q.multiplyInPlace(Quaternion.FromEulerAngles(x, y, z));
      };
      offset(
        "head",
        odd === 1
          ? -0.65
          : -0.44 * change + dip + 0.045 * ill * Math.sin(t * 14),
        track + look * 0.4 + twist * Math.sin(t * 4) * (attack ? 0.06 : 0.23),
        odd === 1 ? 1.42 : twist * (0.36 + 0.14 * Math.sin(t * 4)),
      );
      offset(
        "neck",
        state === "撲擊" ? -0.21 + 0.46 * lunge : -0.13 * change + dip * 0.5,
        0,
        -0.42 * twist,
      );
      offset(
        "mouth",
        change * (0.28 + 0.22 * lunge) +
          (fast && !cat ? 0.09 + 0.04 * breath : 0),
        0,
        0,
      );
      if (!sleep && odd !== 2) {
        offset("earL", -0.12 * ear, cat ? 0.17 * look : 0, 0.16 * ear);
        offset("earR", -0.045 * ear, -0.11 * look, -0.075 * ear);
        if (cat) {
          offset(
            "tip",
            0.19 * Math.sin(phase * 4.7),
            0.37 * Math.sin(phase * 2.2),
            0,
          );
          offset("tail", fast ? 0.105 : 0.167, 0, 0.11 * look);
        }
      }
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
        1 + 0.013 * breath + change * 0.07 * Math.sin(t * 8),
        1,
        1,
      );
      if (dying && bones.thorax) {
        // Buckle at the knees, roll around the rib cage and settle on one
        // shoulder. The contact disc stays level under the articulated rig.
        const kick = Math.sin(Math.PI * Math.min(1, collapse / 0.32));
        const fold = ease((collapse - 0.08) / 0.36);
        const chest = bones.thorax;
        chest.position.y +=
          (0.23 * height - chest.position.y) * down + 0.08 * height * kick;
        offset("body", -0.24 * kick, 0, 1.49 * down);
        offset("head", -0.45 * kick + 0.6 * down, -0.22 * fold, -0.26 * down);
        offset("neck", 0.32 * fold, 0, 0);
        for (let i = 0; i < 4; i++) {
          const bend = i < 2 ? 1 : -1;
          offset("upper" + i, -0.79 * bend * fold, 0, 0.12 * fold);
          offset("lower" + i, 1.48 * bend * fold, 0, 0);
        }
        mat.alpha = 0.64 * (1 - fade);
        if (fade)
          for (const mesh of root.getChildMeshes()) mesh.visibility = 1 - fade;
      }
      for (const m of meshes) {
        if (m.morphTargetManager)
          m.morphTargetManager.getTarget(0).influence = change;
        if (m.morphTargetManager && m.morphTargetManager.numTargets > 1)
          m.morphTargetManager.getTarget(1).influence = blink;
        if (m.material instanceof PBRMaterial) {
          const iris = m.material.emissiveTexture || m.name === "iris";
          const glow = odd === 3 ? 1.2 : twist * 3.2 * (1 - down);
          m.material.emissiveColor.set(
            iris ? glow : 0,
            iris ? glow * 0.32 : 0,
            iris ? glow * 0.09 : 0,
          );
          m.material.albedoColor.set(
            tint * (1 - 0.68 * growth),
            tint * (1 - 0.89 * growth),
            tint * (1 - 0.82 * growth),
          );
        }
      }
      root.position.y = ground;
      if (!dying) plant(surface, root, odd === 3);
      shadow.position.y = 0.012;
    },
  };
}
