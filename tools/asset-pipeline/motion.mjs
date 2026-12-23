import { mat4, quat, vec3 } from "gl-matrix";
export const states = [
  "Idle",
  "Walk",
  "Run",
  "Sit",
  "Sleep",
  "Eat",
  "Drink",
  "Look",
  "Bark",
  "Fear",
  "Follow",
  "Interact",
  "Hurt",
];
const tau = 2 * Math.PI;
export function rig(doc, acc, H, front, rear, neck, muzzle, tail, breed) {
  const short = breed === 3;
  const cat = breed === 8;
  const feedingPitch = [
    0.138, 0.21, 0.151, 0.025, 0.21, 0.21, 0.21, 0.21, 0.21,
  ][breed];
  const skin = doc.createSkin("quadruped"),
    joints = [],
    origins = [],
    parents = [],
    bones = {};
  function joint(name, y, z, parent = 0, x = 0) {
    const node = doc.createNode(name),
      i = joints.length;
    bones[name] = i;
    const pos = [x, y * H, z * H];
    origins.push(pos);
    parents.push(parent);
    node.setTranslation(vec3.sub([], pos, origins[parent] ?? [0, 0, 0]));
    if (i) joints[parent].addChild(node);
    else {
      node.setTranslation(pos);
      skin.setSkeleton(node);
      doc.getRoot().listScenes()[0].addChild(node);
    }
    joints.push(node);
    skin.addJoint(node);
    return i;
  }
  joint("thorax", 0.57, 0);
  joint("neck", 0.64, neck);
  joint("head", 0.81, muzzle, 1);
  joint("jaw", 0.76, muzzle + 0.13, 2);
  joint("tail", 0.66, tail);
  joint("tip", 0.65, tail - 0.17, 4);
  for (const s of [-1, 1])
    joint(s < 0 ? "earL" : "earR", 0.9, muzzle + 0.035, 2, s * 0.09 * H);
  for (let i = 0; i < 4; i++) {
    const z = i < 2 ? front : rear,
      x = (i % 2 ? 1 : -1) * H * 0.107;
    const top = joint("upper" + i, 0.56, z, 0, x);
    joint("lower" + i, 0.3, z + (i < 2 ? -0.036 : 0.071), top, x);
    joint("paw" + i, 0.056, z, top + 1, x);
  }
  skin.setInverseBindMatrices(
    acc(
      "MAT4",
      origins.flatMap((p) =>
        mat4.fromTranslation(
          [],
          p.map((v) => -v),
        ),
      ),
    ),
  );
  // Solve the shoulder/knee chain for a prescribed paw path. The stance
  // segment travels backwards at exactly one stride per cycle. Translation
  // keys absorb the small extension at full reach and keep the toes level.
  for (const state of states) {
    const running = state === "Run",
      moving = running || state === "Walk" || state === "Follow",
      sit = state === "Sit",
      sleep = state === "Sleep",
      eat = ["Drink", "Eat"].includes(state);
    const duration = moving
      ? 1
      : state === "Hurt"
        ? 0.57
        : state === "Bark"
          ? 0.82
          : eat
            ? 1.2
            : 3.2;
    const clip = doc.createAnimation(state),
      frames = 32,
      tracks = new Map();
    function key(i, path, value) {
      const id = i + "-" + path;
      if (!tracks.has(id)) tracks.set(id, { i, path, values: [] });
      tracks.get(id).values.push(...value);
    }
    function rot(i, x, y = 0, z = 0) {
      const q = quat.fromEuler(
        [],
        (x * 360) / tau,
        (y * 360) / tau,
        (z * 360) / tau,
      );
      key(i, "rotation", q);
      return q;
    }
    for (let j = 0; j <= frames; j++) {
      const u = j / frames,
        a = u * tau,
        w = Math.sin(a),
        bob = Math.cos(2 * a);
      const pitch = sit
        ? short
          ? -0.42
          : cat
            ? -0.36
            : -0.56
        : eat
          ? feedingPitch
          : running
            ? 0.075 * w
            : 0;
      const drop = sleep
        ? short
          ? 0.115
          : breed === 4
            ? 0.193
            : cat
              ? 0.235
              : 0.258
        : sit
          ? short
            ? 0.119
            : cat
              ? 0.133
              : breed === 2
                ? 0.198
                : 0.21
          : eat
            ? 0.099
            : state === "Fear"
              ? 0.055
              : moving
                ? 0.035 + 0.022 * bob
                : 0.006;
      const center = [
        moving ? 0.015 * w * H : 0,
        (0.57 - drop + 0.004 * w) * H,
        0,
      ];
      key(0, "translation", center);
      const body = rot(
        0,
        pitch,
        0,
        state === "Hurt"
          ? 0.23 * Math.sin(Math.PI * u)
          : moving
            ? 0.035 * w
            : 0,
      );
      rot(
        1,
        eat
          ? 0.91 + 0.055 * w
          : sleep
            ? short
              ? 0.53
              : 0.76
            : sit
              ? 0.29
              : state === "Bark"
                ? -0.31
                : state === "Fear"
                  ? 0.19
                  : 0.034 * w,
        state === "Look" ? 0.37 * w : 0.03 * w,
      );
      rot(
        2,
        eat
          ? 0.55 + 0.11 * w
          : sleep
            ? 0.28
            : state === "Bark"
              ? -0.32 * Math.sin(Math.PI * u)
              : 0.05 * w,
        sleep ? 0.52 : 0.07 * w,
        state === "Interact" ? 0.21 * w : 0,
      );
      rot(
        3,
        state === "Bark"
          ? 0.45 * Math.sin(Math.PI * u)
          : eat
            ? 0.16 * (1 + bob)
            : 0.018 * (1 + w),
      );
      rot(
        4,
        state === "Fear"
          ? cat
            ? -0.21
            : -0.66
          : sleep
            ? 0.51
            : sit
              ? 0.81
              : 0.06 * w,
        Math.sin(a * (state === "Interact" ? 6 : 2)) * (sleep ? 0.03 : 0.31),
      );
      rot(5, 0.05 * w, 0.23 * Math.sin(2 * a - 0.7));
      for (let i = 6; i < 8; i++)
        rot(i, (state === "Fear" ? -0.6 : 0) + 0.09 * Math.sin(3 * a + i));
      for (let i = 0; i < 4; i++) {
        const t = 8 + 3 * i,
          back = i >= 2;
        const phase =
          (u + (running ? [0, 0.13, 0.5, 0.63] : [0, 0.5, 0.73, 0.23])[i]) % 1;
        const stance = running ? (short ? 0.29 : 0.37) : 0.6,
          r = Math.max(0, (phase - stance) / (1 - stance));
        const reach = (running ? 2.05 : 1.12) * stance;
        const stride =
          phase < stance ? 0.5 - phase / stance : -0.5 + r * r * (3 - 2 * r);
        const lift = moving
          ? Math.sin(Math.PI * r) ** 2 * (running ? 0.205 : 0.112)
          : 0;
        const z = moving
          ? stride * reach
          : sleep
            ? back
              ? 0.12
              : 0.32
            : sit
              ? back
                ? 0.12
                : -0.09
              : 0;
        const ankle = vec3.add([], origins[t + 2], [0, H * lift, H * z]);
        const shoulder = vec3.add(
          [],
          center,
          vec3.transformQuat([], joints[t].getTranslation(), body),
        );
        const dy = (shoulder[1] - ankle[1]) / H,
          dz = (ankle[2] - shoulder[2]) / H;
        const flex =
          Math.acos(Math.min(1, Math.hypot(dy, dz) / 0.52)) * (back ? -1 : 1);
        const slope = -Math.atan2(dz, dy),
          first = slope + flex + (back ? 0.27 : -0.14),
          second = slope - flex + (back ? -0.27 : 0.14);
        const qa = rot(t, first - pitch),
          qb = rot(t + 1, second - first);
        const leg = quat.multiply([], body, qa);
        const knee = vec3.add(
          [],
          shoulder,
          vec3.transformQuat([], joints[t + 1].getTranslation(), leg),
        );
        const inv = quat.invert([], quat.multiply([], leg, qb));
        key(
          t + 2,
          "translation",
          vec3.transformQuat([], vec3.sub([], ankle, knee), inv),
        );
        key(t + 2, "rotation", inv);
      }
    }
    const times = acc(
      "SCALAR",
      Array.from({ length: frames + 1 }, (_, i) => (i * duration) / frames),
    );
    for (const { i, path, values } of tracks.values()) {
      const sampler = doc
        .createAnimationSampler()
        .setInput(times)
        .setOutput(acc(path === "rotation" ? "VEC4" : "VEC3", values));
      clip
        .addSampler(sampler)
        .addChannel(
          doc
            .createAnimationChannel()
            .setSampler(sampler)
            .setTargetNode(joints[i])
            .setTargetPath(path),
        );
    }
  }
  return { skin, bones };
}
