import { AssetContainer, Quaternion, Vector3, TransformNode } from "./babylon";
type Entries = ReturnType<AssetContainer["instantiateModelsToScene"]>;
export const playback = () => ({
  clip: "",
  prior: "",
  fade: 1,
  last: -1,
  cycle: 0,
  anchors: Array.from({ length: 4 }, (): Vector3 | null => null),
  speed: 0,
});
// Sample the authored tracks at simulation time. Stopping the simulation
// also stops blending. Carry just the clocks across LOD, never target nodes.
export function mixer(
  entries: Entries,
  clock = playback(),
  mapping: Record<string, string> = {},
) {
  const semantics = new Map(
    Object.entries(mapping).map(([state, clip]) => [clip, state]),
  );
  const clips = new Map(
    entries.animationGroups.map((group) => [
      semantics.get(group.name) ?? group.name,
      {
        duration: group.to,
        tracks: group.targetedAnimations.map(({ animation, target }) => ({
          animation,
          node: target as TransformNode,
          key: target.name + "#" + animation.targetProperty,
        })),
      },
    ]),
  );
  const old = new Map(
    [...clips].map(([name, c]) => [
      name,
      new Map(c.tracks.map((t) => [t.key, t.animation])),
    ]),
  );
  function sample(state: string, t: number, rate: number, freeze = false) {
    const name = clips.has(state) ? state : "Idle";
    const dt = clock.last < 0 ? 0 : Math.min(0.17, Math.max(0, t - clock.last));
    clock.last = t;
    if (name !== clock.clip) {
      clock.prior = clock.clip;
      clock.clip = name;
      clock.fade = clock.prior ? 0 : 1;
    }
    const resting = [name, clock.prior].some((k) =>
      ["Sit", "Sleep"].includes(k),
    );
    clock.fade = Math.min(1, clock.fade + dt / (resting ? 0.48 : 0.23));
    const blend = clock.fade * clock.fade * (3 - 2 * clock.fade);
    if (!freeze) clock.cycle += dt * rate;
    const frame = (key: string, duration: number) =>
      ["Walk", "Follow", "Run"].includes(key)
        ? (clock.cycle % 1) * duration
        : freeze
          ? 0
          : (t * 60) % duration;
    const current = clips.get(name),
      prev = clips.get(clock.prior);
    if (!current) return;
    const time = frame(name, current.duration);
    for (const { animation, node, key } of current.tracks) {
      const value = animation.evaluate(time);
      const from =
        clock.fade < 1 && prev
          ? old
              .get(clock.prior)
              ?.get(key)
              ?.evaluate(frame(clock.prior, prev.duration))
          : undefined;
      if (animation.targetProperty === "rotationQuaternion") {
        const q = (node.rotationQuaternion ??= Quaternion.Identity());
        if (from) Quaternion.SlerpToRef(from, value, blend, q);
        else q.copyFrom(value);
      } else {
        const out =
          animation.targetProperty === "scaling" ? node.scaling : node.position;
        if (from) Vector3.LerpToRef(from, value, blend, out);
        else out.copyFrom(value);
      }
    }
  }
  return { clock, sample };
}
