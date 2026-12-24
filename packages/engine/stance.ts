import { Quaternion, Vector3, TransformNode } from "./babylon";
import type { playback } from "./mixer";
type Clock = ReturnType<typeof playback>;
const rotate = (v: Vector3, q: Quaternion) =>
  v.rotateByQuaternionToRef(q, new Vector3());
const alignment = (from: Vector3, to: Vector3) =>
  Quaternion.FromUnitVectorsToRef(
    from.normalizeToNew(),
    to.normalizeToNew(),
    Quaternion.Identity(),
  );

// World contact anchors survive geometry swaps. Solve in the shoulder parent's
// coordinates, which also removes the glTF handedness conversion and actor scale.
export function stance(
  nodes: Record<string, TransformNode>,
  clock: Clock,
  scale: number,
  cat: boolean,
  runSupport: number,
) {
  const chains = Array.from({ length: 4 }, (_, i) => ({
    top: nodes["upper" + i],
    mid: nodes["lower" + i],
    end: nodes["paw" + i],
  }));
  return (
    ground: (x: number, z: number) => number,
    root: TransformNode,
    abnormal: boolean,
  ) => {
    const run = clock.clip === "Run",
      moving = run || clock.clip === "Walk" || clock.clip === "Follow";
    for (const [i, { top, mid, end }] of chains.entries()) {
      if (!top || !mid || !end) continue;
      const phase =
        (clock.cycle +
          (run
            ? [0, 0.13, 0.5, 0.63]
            : cat
              ? [0, 0.5, 0.81, 0.31]
              : [0, 0.5, 0.73, 0.23])[i]) %
        1;
      const duty = run ? runSupport : cat ? 0.62 : 0.6;
      const planted = moving && phase < duty && clock.fade > 0.85;
      if (!planted || abnormal) clock.anchors[i] = null;
      if (abnormal || (!planted && clock.fade === 1)) continue;
      const parent = top.parent as TransformNode;
      const matrix = parent.computeWorldMatrix(true);
      const u = top.rotationQuaternion!,
        m = mid.rotationQuaternion!,
        p = end.rotationQuaternion!;
      const second = u.multiply(m),
        orientation = second.multiply(p);
      const a = rotate(mid.position, u),
        b = rotate(end.position, second);
      const sample = Vector3.TransformCoordinates(
        top.position.add(a).addInPlace(b),
        matrix,
      );
      const size = scale * root.scaling.x;
      const floor =
        ground(sample.x, sample.z) + (nodes.paw0.metadata?.pad ?? 0.056) * size;
      if (!planted && sample.y >= floor) continue;
      const pin = clock.anchors[i];
      if (!pin || Vector3.DistanceSquared(pin, sample) > (0.35 * size) ** 2)
        clock.anchors[i] = new Vector3(sample.x, floor, sample.z);
      const target = Vector3.TransformCoordinates(
        clock.anchors[i]!,
        matrix.clone().invert(),
      ).subtractInPlace(top.position);
      const A = a.length(),
        B = b.length(),
        distance = target.length();
      if (distance < 1e-5) continue;
      const axis = target.scale(1 / distance);
      const d = Math.max(
        Math.abs(A - B) + 0.00001,
        Math.min(distance, A + B - 0.00001),
      );
      top.position.addInPlace(axis.scale(Math.min(distance - d, scale * 0.11)));
      const reach = (d * d + A * A - B * B) / (2 * d);
      const normal = a.subtract(axis.scale(Vector3.Dot(a, axis)));
      if (normal.lengthSquared() < 1e-10) normal.set(0, 0, i < 2 ? -1 : 1);
      const elbow = axis
        .scale(reach)
        .addInPlace(
          normal
            .normalize()
            .scale(Math.sqrt(Math.max(0, A * A - reach * reach))),
        );
      const upper = alignment(a, elbow).multiply(u);
      const lower = alignment(b, axis.scale(d).subtractInPlace(elbow)).multiply(
        second,
      );
      u.copyFrom(upper);
      m.copyFrom(Quaternion.Inverse(upper).multiply(lower));
      p.copyFrom(Quaternion.Inverse(lower).multiply(orientation));
    }
  };
}
