import { touch } from "../shared/device";
import { collapses, ease } from "./fall";
import { groundHeight } from "./ground";
import { library } from "./library";
import { Scene } from "./babylon";
import { puppet } from "./pet";
import { Game } from "../simulation";
import { distance } from "../shared";
import { z } from "zod";
import { breeds } from "../content";
import { neighbors } from "./neighbors";
export async function actors(scene: Scene, g: Game) {
  const assets = library(scene),
    people = neighbors(scene, g, assets);
  const schema = z
    .array(
      z.object({
        joints: z.record(z.string(), z.string()),
        clips: z.record(z.string(), z.string()),
        model: z.string().regex(/^\/pet\d\.glb$/),
        anatomy: z.object({
          scale: z.number().positive(),
          coat: z.string(),
          stride: z.object({
            walk: z.number().positive(),
            run: z.number().positive(),
            runSupport: z.number().min(0.12).max(0.5),
          }),
        }),
        near: z.object({ bounds: z.array(z.number()) }),
        lod: z.string().regex(/^\/far\d\.glb$/),
      }),
    )
    .length(breeds.length);
  const registry = await fetch("/registry.json")
    .then((r) => r.json())
    .then((data) => schema.parse(data))
    .catch((error) => {
      console.warn(error);
      return breeds.map((_, i) => ({
        joints: {},
        clips: {},
        model: "/pet" + i + ".glb",
        near: { bounds: [1, 0.7, 1] },
        lod: "/far" + i + ".glb",
      }));
    });
  await people.ready;
  const paths = registry.flatMap((a) => [a.model, a.lod]);
  // Use the same distance bands for first visibility, spawning and quality changes.
  const select = (d: number, previous?: number) =>
    Number(
      d > 13 * g.detail + (previous === undefined ? 0 : previous % 2 ? -1 : 1),
    );
  await Promise.all(
    g.near.map((a) =>
      assets.request(paths[a.breed * 2 + select(distance(a, g.p))]),
    ),
  );
  const live = new Map<
    number,
    {
      pet: ReturnType<typeof puppet>;
      key: number;
      room: number;
      travelled: number;
      turn: number;
    }
  >();
  scene.onDisposeObservable.addOnce(() => {
    live.clear();
  });
  const dying = new Map<number, number>();
  let doorway = -1;
  return () => {
    // Reuse only actors from across the current threshold. Dormant rigs
    // neither animate nor participate in picks, shadows or the simulation.
    if (g.room) doorway = g.local;
    else if (doorway >= 0 && distance(g.p, g.blocks[doorway].door) > 12)
      doorway = -1;
    const adjacent = g.room ? -1 : doorway;
    people.render(adjacent);
    const near = g.near;
    collapses(g, dying);
    for (const id of dying.keys()) near.push(g.pets[id]);
    const phone = touch && Math.min(innerWidth, innerHeight) <= 600;
    for (const [id, v] of live)
      if (!near.some((a) => a.id === id)) {
        if (
          doorway >= 0 &&
          v.room === adjacent &&
          g.pets[id]?.hp > 0 &&
          g.pets[id].room === adjacent
        ) {
          if (v.pet.root.isEnabled()) v.pet.root.setEnabled(false);
          continue;
        }
        v.pet.dispose();
        live.delete(id);
      }
    for (const a of near) {
      let actor = live.get(a.id);
      const key = a.breed * 2 + select(distance(a, g.p), actor?.key);
      if (actor?.key !== key) {
        const desired = assets.get(paths[key]);
        const chosen =
          !desired && assets.failed.has(paths[key]) ? key ^ 1 : key;
        const asset =
          desired ?? (chosen !== key ? assets.get(paths[chosen]) : undefined);
        if (asset && chosen !== actor?.key) {
          const next = puppet(
            scene,
            asset,
            registry[a.breed],
            actor && actor.key >> 1 === a.breed ? actor.pet.clock : undefined,
          );
          assets.pin(paths[chosen], next.root);
          if (actor) {
            next.root.position.copyFrom(actor.pet.root.position);
            next.root.rotation.copyFrom(actor.pet.root.rotation);
          } else next.root.rotation.y = a.yaw;
          actor?.pet.dispose();
          actor = {
            pet: next,
            key: chosen,
            room: g.local,
            travelled: 0,
            turn: 0,
          };
          live.set(a.id, actor);
        }
      }
      // The old LOD keeps moving and blending while its replacement streams in.
      if (!actor) continue;
      const { pet } = actor;
      if (!pet.root.isEnabled() || actor.room !== g.local) {
        pet.root.setEnabled(true);
        actor.room = g.local;
        pet.root.position.set(a.x, 0, a.z);
        pet.root.rotation.y = a.yaw;
        pet.clock.anchors.fill(null);
        pet.clock.last = -1;
        actor.travelled = actor.turn = 0;
        pet.clock.speed = a.speed;
      }
      pet.root.metadata ??= { animalId: a.id };
      const pos = pet.root.position;
      const alpha =
        distance({ x: pos.x, z: pos.z }, a) > 1 || (pos.x === 0 && pos.z === 0)
          ? 1
          : Math.min(1, scene.getEngine().getDeltaTime() / 92);
      const oldX = pos.x,
        oldZ = pos.z,
        oldYaw = pet.root.rotation.y;
      pos.x += (a.x - pos.x) * alpha;
      pos.z += (a.z - pos.z) * alpha;
      pet.root.rotation.y +=
        Math.atan2(
          Math.sin(a.yaw - pet.root.rotation.y),
          Math.cos(a.yaw - pet.root.rotation.y),
        ) *
        (1 - Math.exp(-scene.getEngine().getDeltaTime() / 90));
      const change = g.change(a);
      const growth = change * change * (3 - 2 * change);
      const height = registry[a.breed].near.bounds[1] || 0.7;
      // Keep the muzzle close to the authored reach during the wind-up.
      const size = a.scale * (1 + growth * Math.max(0.54, 1.04 / height - 1));
      const boost = phone ? growth : 0;
      pet.root.scaling.set(
        size * (1 + boost * 0.16),
        size * (1 + boost * 0.12),
        a.scale * (1 + growth * Math.max(0.03, 0.6 / height - 1)),
      );
      const collapse = dying.get(a.id);
      if (collapse !== undefined) {
        // Recoil backwards, but never slide through a wall.
        const back = 0.44 * ease(collapse / 0.31);
        const x = a.x - Math.sin(a.yaw) * back,
          z = a.z - Math.cos(a.yaw) * back;
        if (g.walkable(x, z) && g.clear(a, { x, z })) {
          pos.x = x;
          pos.z = z;
        }
      }
      const bite = g.fatalBite?.id === a.id ? g.fatalBite.progress : undefined;
      if (bite !== undefined) {
        const facing = Math.atan2(g.p.x - a.x, g.p.z - a.z);
        const leap = Math.sin(Math.min(1, bite / 0.83) * Math.PI) ** 4;
        pos.x = a.x + Math.sin(facing) * leap * 0.36;
        pos.z = a.z + Math.cos(facing) * leap * 0.36;
        pet.root.rotation.y = facing + (phone ? 0.24 : 0.14);
      }
      // Reduce pose sampling cost at distance. Keep interpolating the root.
      actor.travelled += Math.hypot(pos.x - oldX, pos.z - oldZ);
      actor.turn += pet.root.rotation.y - oldYaw;
      const far = g.detail < 1 && distance(a, g.p) > 8 && !a.hit && !change;
      if (
        far &&
        pet.clock.last >= 0 &&
        g.time - pet.clock.last >= 0 &&
        g.time - pet.clock.last < (g.detail < 0.7 ? 1 / 15 : 1 / 30)
      )
        continue;
      pet.pose(
        g.time + (bite ?? 0),
        bite !== undefined ? "撲擊" : a.goal,
        a.speed,
        a.goal === "Look" || a.goal === "Interact"
          ? Math.sin(Math.atan2(g.p.x - a.x, g.p.z - a.z) - a.yaw)
          : Math.sin(g.time) * 0.3,
        change,
        g.clue(a) ? a.level || 2 : 0,
        a.tint,
        groundHeight(pos.x, pos.z, g.room),
        (x, z) => groundHeight(x, z, g.room),
        actor.travelled,
        actor.turn,
        a.intent === "嗅聞" && a.goal === "Look",
        bite !== undefined
          ? Math.min(1, bite / 0.83)
          : a.hit
            ? Math.max(0, 1 - (a.hit - g.time) / 0.66)
            : 0,
        a.stage === "Symptomatic" ? 1 : a.stage === "Incubating" ? 0.26 : 0,
        collapse,
      );
      actor.travelled = actor.turn = 0;
    }
  };
}
