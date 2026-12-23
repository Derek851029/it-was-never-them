import { Scene, LoadAssetContainerAsync } from "./babylon";
import { puppet } from "./pet";
import { Game } from "../simulation";
import { distance } from "../shared";
import { z } from "zod";
import { breeds } from "../content";
import { neighbors } from "./neighbors";
export async function actors(scene: Scene, g: Game) {
  const people = neighbors(scene, g);
  const schema = z
    .array(
      z.object({
        model: z.string().regex(/^\/pet\d\.glb$/),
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
        model: "/pet" + i + ".glb",
        lod: "/far" + i + ".glb",
      }));
    });
  const assets = await Promise.all(
    registry
      .flatMap((a) => [a.model, a.lod])
      .map((path) =>
        LoadAssetContainerAsync(path, scene).catch((e) => {
          console.warn(e);
          return undefined;
        }),
      ),
  );
  const live = new Map<
    number,
    { pet: ReturnType<typeof puppet>; key: number }
  >();
  scene.onDisposeObservable.addOnce(() => {
    for (const asset of assets) asset?.dispose();
    live.clear();
  });
  return () => {
    people();
    const near = g.near;
    for (const [id, v] of live)
      if (!near.some((a) => a.id === id)) {
        v.pet.dispose();
        live.delete(id);
      }
    for (const a of near) {
      const key = a.breed * 2 + Number(distance(a, g.p) > 13);
      let actor = live.get(a.id);
      if (actor?.key !== key) {
        actor?.pet.dispose();
        actor = { pet: puppet(scene, assets[key]), key };
        live.set(a.id, actor);
      }
      const { pet } = actor;
      pet.root.metadata ??= { animalId: a.id };
      const pos = pet.root.position;
      const alpha =
        distance({ x: pos.x, z: pos.z }, a) > 1 || (pos.x === 0 && pos.z === 0)
          ? 1
          : Math.min(1, scene.getEngine().getDeltaTime() / 92);
      pos.x += (a.x - pos.x) * alpha;
      pos.z += (a.z - pos.z) * alpha;
      pet.root.rotation.y +=
        Math.atan2(
          Math.sin(a.yaw - pet.root.rotation.y),
          Math.cos(a.yaw - pet.root.rotation.y),
        ) * Math.min(1, alpha * 2);
      pet.root.scaling.setAll(a.scale);
      pet.pose(
        g.time,
        a.goal,
        a.speed,
        Math.sin(g.time) * 0.3,
        g.change(a),
        g.clue(a) ? a.level || 2 : 0,
        a.tint,
        g.room?.store
          ? 0.063
          : g.room
            ? 0.075
            : Math.abs(pos.x) >= 5 &&
                Math.abs(pos.x) <= 45 &&
                [11, 31].some((z) => Math.abs(Math.abs(pos.z) - z) < 7.5)
              ? 0.067
              : 0,
      );
    }
  };
}
