import { dress } from "./wardrobe";
import { groundHeight } from "./ground";
import { surface } from "./surfaces";
import {
  Mesh,
  Quaternion,
  MeshBuilder,
  Scene,
  TransformNode,
  AssetContainer,
} from "./babylon";
import { Game } from "../simulation";
import { mixer } from "./mixer";
import type { Library } from "./library";
import { random } from "../shared";

export function appearance(seed: number, id: number) {
  const r = random(seed ^ Math.imul(id + 11, 0x45d9f3b));
  const style = Math.floor(r() * 18);
  return {
    style,
    base: style % 6,
    height: 0.927 + r() * 0.14,
    width: 0.901 + r() * 0.207,
    maturity: r(),
    face: r(),
  };
}
function figure(scene: Scene, asset: AssetContainer, g: Game, id: number) {
  const anchor = new TransformNode("neighbor", scene);
  const { style, base, width, height, maturity, face } = appearance(g.seed, id);
  anchor.metadata = { residentId: id, style };
  const entries = asset.instantiateModelsToScene((n) => n, false, {
    doNotInstantiate: true,
  });
  for (const root of entries.rootNodes) root.parent = anchor;
  for (const mesh of anchor.getChildMeshes()) {
    if (mesh instanceof Mesh) dress(mesh, style);
    mesh.receiveShadows = true;
    mesh.layerMask |= 0x10000000;
    mesh.isPickable = false;
  }
  anchor.scaling.set(width * 0.01, height * 0.01, width * 0.01);
  const shade = MeshBuilder.CreatePlane(
    "contact",
    { width: 92, height: 66 },
    scene,
  );
  shade.material = surface(scene, "shade");
  shade.parent = anchor;
  shade.rotation.x = Math.PI / 2;
  shade.position.y = 0.7;
  shade.isPickable = false;
  const player = mixer(entries);
  const parts = anchor.getChildTransformNodes();
  const select = (name: string) =>
    parts.find((n) =>
      new RegExp("^(mixamorig:)?" + name + "_\\d+$").test(n.name),
    );
  const head = select("Head"),
    jaw = select("Jaw"),
    brow = select("Eyebrow_L"),
    arm = select("Lower_Arm_R");
  // Bone-local variation keeps hair, teeth and jaw in the same frame.
  if (head) {
    head.scaling.x *= 0.954 + 0.1 * face;
    head.scaling.y *= 1.04 - 0.08 * face;
    head.scaling.z *= 0.98 + 0.052 * maturity;
  }
  const rest = new Map(
    [head, jaw, brow, arm].map((n) => [n, n?.rotationQuaternion?.clone()]),
  );
  const animated = new Set(
    entries.animationGroups.flatMap((group) =>
      group.targetedAnimations
        .filter((t) => t.animation.targetProperty === "rotationQuaternion")
        .map((t) => group.name + t.target.name),
    ),
  );
  function gesture(
    n: TransformNode | undefined,
    pitch: number,
    yaw: number,
    roll: number,
  ) {
    if (!n?.rotationQuaternion) return;
    const initial = rest.get(n);
    if (initial && !animated.has(player.clock.clip + n.name))
      n.rotationQuaternion.copyFrom(initial);
    n.rotationQuaternion.multiplyInPlace(
      Quaternion.FromEulerAngles(pitch, yaw, roll),
    );
  }
  let relation = g.people.find((n) => n.id === id)!.relation,
    talking = -1;
  return {
    anchor,
    room: g.local,
    dispose() {
      entries.dispose();
      anchor.dispose();
    },
    draw({ n, x, z, yaw, moving }: Game["visiblePeople"][number]) {
      if (n.relation !== relation) {
        relation = n.relation;
        talking = g.time + 3.6;
      }
      const alarm = Math.min(1, n.alert / 65);
      const talk = !moving && (g.time < talking || n.talkingUntil > g.time);
      const dir = talk ? Math.atan2(g.p.x - x, g.p.z - z) : yaw;
      const delta = dir - anchor.rotation.y;
      anchor.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        (player.clock.last < 0
          ? 1
          : 1 - Math.exp(-scene.getEngine().getDeltaTime() / 105));
      anchor.position.set(x, groundHeight(x, z, g.room), z);
      const speed = g.room ? 0.72 : moving ? 0.81 + 0.07 * (n.id % 5) : 0;
      player.sample(
        talk ? "Talk" : moving ? "Walk" : "Idle",
        g.time + id * 0.27,
        speed / ([1.62, 1.62, 1.49, 1.58, 1.42, 1.87][base] * height),
      );
      const time = g.time + id * 0.71;
      const glance = Math.atan2(g.p.x - x, g.p.z - z) - anchor.rotation.y;
      const focus = Math.atan2(Math.sin(glance), Math.cos(glance));
      const look =
        Math.abs(focus) < 1.42 && Math.hypot(g.p.x - x, g.p.z - z) < 4;
      const voice = talk ? player.clock.fade : 0;
      gesture(
        head,
        maturity * 0.092 +
          Math.sin(time * (4.1 + face)) * 0.056 * voice -
          alarm * 0.104,
        look ? -0.39 * focus : (0.048 + 0.23 * alarm) * Math.sin(time * 1.6),
        -0.035 * voice,
      );
      gesture(jaw, voice * (0.074 + 0.065 * Math.sin(time * 18)), 0, 0);
      gesture(brow, 0.092 * voice + 0.12 * alarm, 0, 0);
      gesture(
        arm,
        alarm * 0.21 + voice * (0.25 + Math.sin(time * 4) * 0.14),
        0,
        voice * 0.17,
      );
    },
  };
}
export function neighbors(scene: Scene, g: Game, library: Library) {
  const live = new Map<number, ReturnType<typeof figure>>();
  const model = (id: number) =>
    "/resident" + appearance(g.seed, id).base + ".glb";
  return {
    ready: Promise.all(
      g.visiblePeople.map(({ n }) => library.request(model(n.id))),
    ),
    render(adjacent: number) {
      const all = g.visiblePeople;
      for (const [id, actor] of live)
        if (!all.some(({ n }) => n.id === id)) {
          if (
            (g.room || adjacent >= 0) &&
            actor.room === adjacent &&
            !g.evacuated
          ) {
            if (actor.anchor.isEnabled()) actor.anchor.setEnabled(false);
            continue;
          }
          actor.dispose();
          live.delete(id);
        }
      for (const person of all) {
        const id = person.n.id;
        if (!live.has(id)) {
          const asset = library.get(model(id));
          if (!asset) continue;
          const next = figure(scene, asset, g, id);
          library.pin(model(id), next.anchor);
          live.set(id, next);
        }
        const actor = live.get(id)!;
        if (!actor.anchor.isEnabled()) actor.anchor.setEnabled(true);
        actor.room = g.local;
        actor.draw(person);
      }
    },
  };
}
