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
import { anatomy } from "./anatomy.mjs";
export function rig(doc, acc, breed) {
  const {
    scale: H,
    landmarks: {
      front,
      rear,
      neck,
      head: muzzle,
      tail,
      shoulder: topY,
      knee: midY,
      track,
    },
    stride,
    flex: spineArc,
  } = anatomy[breed];
  const pad = breed === 3 ? 0.044 : 0.056;
  const short = breed === 3;
  const cat = breed === 8;
  const feedingPitch = [
    0.072, 0.416, 0.198, 0.17, 0.215, 0.148, 0.181, 0.265, 0.237,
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
      x = (i % 2 ? 1 : -1) * H * track;
    const top = joint("upper" + i, topY, z, 0, x);
    joint(
      "lower" + i,
      midY,
      z + (i < 2 ? -0.054 : 0.094) * (short ? 0.67 : 1),
      top,
      x,
    );
    joint("paw" + i, pad, z, top + 1, x);
  }
  joint("lumbar", 0.56, -0.052);
  joint("scapulaL", topY + 0.072, front - 0.081, 0, -track * H);
  joint("scapulaR", topY + 0.072, front - 0.081, 0, track * H);
  for (const k of [4, 8, 11, 14, 17]) {
    const parent = k === 8 ? 21 : k === 11 ? 22 : 20;
    joints[parent].addChild(joints[k]);
    joints[k].setTranslation(vec3.sub([], origins[k], origins[parent]));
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
  // segment travels backwards at exactly one stride per cycle. The shoulder
  // or hip moves to absorb excess reach while the toes stay level.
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
          ? -0.39
          : cat
            ? -0.56
            : -0.57
        : eat
          ? feedingPitch
          : running
            ? 0.075 * w
            : 0;
      const drop = sleep
        ? [0.302, 0.341, 0.37, 0.17, 0.308, 0.293, 0.348, 0.28, 0.316][breed]
        : sit
          ? short
            ? 0.117
            : cat
              ? 0.19
              : breed === 2
                ? 0.221
                : 0.216
          : eat
            ? 0.099
            : state === "Fear"
              ? 0.055
              : moving
                ? (short ? 0.023 : 0.052) + (running ? 0.019 : 0.012) * bob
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
          ? 0.89 + 0.034 * w
          : sleep
            ? [0.526, 0.75, 0.58, 0.84, 0.701, 0.674, 0.522, 0.67, 0.56][breed]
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
          ? 0.52 + 0.065 * w
          : sleep
            ? 0.28
            : state === "Bark"
              ? -0.32 * Math.sin(Math.PI * u)
              : 0.05 * w,
        sleep ? (cat ? 0.61 : 0.59) : 0.07 * w,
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
            : breed === 5
              ? -0.43
              : -0.66
          : sleep
            ? [
                0.205, -1.46, -0.887, -1.32, -1.19, 0.251, -0.666, 0.019,
                -0.131,
              ][breed]
            : sit
              ? [0.49, -1.13, -0.08, -1.05, -0.515, 1.04, 0.074, 0.581, 0.619][
                  breed
                ]
              : (cat ? 0.17 : 0.073) * w,
        Math.sin(a * (state === "Interact" ? 6 : 2)) *
          (sleep ? 0.03 : cat ? 0.39 : 0.24) +
          (sleep ? 1.14 : sit ? 0.81 : 0),
      );
      rot(5, 0.05 * w, 0.23 * Math.sin(2 * a - 0.7));
      for (let i = 6; i < 8; i++)
        rot(i, (state === "Fear" ? -0.6 : 0) + 0.09 * Math.sin(3 * a + i));
      const spine = rot(
        20,
        sit
          ? [
              0.148, -0.114, -0.155, 0.028, -0.18, -0.175, -0.149, -0.097,
              0.112,
            ][breed]
          : sleep
            ? [
                -0.284, -0.086, -0.045, -0.245, -0.433, -0.335, -0.115, -0.471,
                0.057,
              ][breed]
            : moving
              ? spineArc * (running ? 1.5 : 0.42) * w
              : 0,
        moving ? spineArc * Math.cos(a) : 0,
      );
      for (let i = 0; i < 4; i++) {
        const t = 8 + i * 3,
          back = i >= 2,
          side = i % 2 ? 1 : -1;
        const phase =
          (u +
            (running
              ? [0, 0.13, 0.5, 0.63]
              : cat
                ? [0, 0.5, 0.81, 0.31]
                : [0, 0.5, 0.73, 0.23])[i]) %
          1;
        const stance = running ? stride.runSupport : cat ? 0.62 : 0.6;
        const r = Math.max(0, (phase - stance) / (1 - stance));
        const length = running ? stride.run : stride.walk;
        const travel =
          length *
          stance *
          (phase < stance ? 0.5 - phase / stance : -0.5 + r * r * (3 - 2 * r));
        const lift = moving
          ? Math.sin(Math.PI * r) ** 2 *
            (running ? 0.167 : 0.094) *
            (short ? 0.53 : cat ? 0.76 : 1)
          : 0;
        const slide = moving
          ? travel
          : sleep
            ? back
              ? short
                ? 0.242
                : cat
                  ? 0.278
                  : 0.334
              : [0.404, 0.288, 0.29, 0.281, 0.301, 0.395, 0.271, 0.401, 0.287][
                  breed
                ]
            : sit
              ? back
                ? short
                  ? 0.214
                  : 0.311
                : -0.037
              : eat
                ? back
                  ? -0.04
                  : side * 0.086 + 0.058
                : 0;
        const ankle = vec3.add([], origins[t + 2], [
          sleep || (sit && back) || (eat && !back)
            ? side * (back ? 0.071 : 0.044) * H
            : 0,
          H * lift,
          H * slide,
        ]);
        // Each scapula glides along the rib cage, the hind pair follows the pelvis.
        const parent = back ? 20 : 21 + i;
        const guide = back
          ? spine
          : rot(
              parent,
              moving ? -0.46 * travel : sleep ? -0.12 : 0,
              0,
              side * (eat ? 0.085 : 0.017),
            );
        const shift = vec3.clone(joints[parent].getTranslation());
        if (!back) {
          shift[2] +=
            H *
            (moving
              ? travel * 0.33
              : sleep
                ? [
                    0.167, 0.048, 0.094, 0.141, 0.139, 0.156, 0.118, 0.151,
                    0.151,
                  ][breed]
                : eat
                  ? 0.082
                  : 0);
          shift[1] +=
            H *
            (sleep
              ? [0.048, 0.101, 0.071, 0, 0.103, 0, 0.079, 0, 0.071][breed]
              : moving
                ? lift * 0.25 - 0.03 * Math.abs(travel)
                : eat
                  ? -0.026
                  : 0);
          key(parent, "translation", shift);
        }
        const torso = quat.multiply([], body, guide);
        const shoulder = vec3.add(
          [],
          center,
          vec3.transformQuat([], shift, body),
        );
        vec3.add(
          shoulder,
          shoulder,
          vec3.transformQuat([], joints[t].getTranslation(), torso),
        );
        const v = vec3.sub([], ankle, shoulder);
        const upper = joints[t + 1].getTranslation(),
          lower = joints[t + 2].getTranslation();
        const A = vec3.length(upper),
          B = vec3.length(lower),
          sign = back ? -1 : 1;
        // Glide the limb root along the ribcage at full extension. Never
        // lengthen a shin or scale the paw to reach a key.
        const distance = vec3.length(v),
          dist = Math.min(distance, A + B - 0.00001);
        const correction = vec3.scale([], v, (distance - dist) / distance);
        vec3.add(shoulder, shoulder, correction);
        key(
          t,
          "translation",
          vec3.add(
            [],
            joints[t].getTranslation(),
            vec3.transformQuat([], correction, quat.invert([], torso)),
          ),
        );
        const angle = (x, y) =>
          Math.acos(
            Math.max(
              -1,
              Math.min(1, (x * x + dist * dist - y * y) / (2 * x * dist)),
            ),
          );
        const slope = -Math.atan2(v[2], -v[1]);
        const roll = Math.atan2(v[0], Math.hypot(v[1], v[2]));
        const tilt = quat.setAxisAngle([], [1, 0, 0], slope);
        quat.multiply(tilt, tilt, quat.setAxisAngle([], [0, 0, 1], roll));
        const orient = (d, bone) =>
          quat.multiply(
            [],
            tilt,
            quat.setAxisAngle([], [1, 0, 0], d + Math.atan2(bone[2], -bone[1])),
          );
        const first = orient(sign * angle(A, B), upper),
          second = orient(-sign * angle(B, A), lower);
        key(t, "rotation", quat.multiply([], quat.invert([], torso), first));
        key(
          t + 1,
          "rotation",
          quat.multiply([], quat.invert([], first), second),
        );
        const knee = vec3.add(
          [],
          shoulder,
          vec3.transformQuat([], upper, first),
        );
        const inv = quat.invert([], second);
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
