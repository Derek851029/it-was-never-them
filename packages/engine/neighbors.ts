import { groundHeight } from "./ground";
import { surface } from "./surfaces";
import { MeshBuilder, Scene, TransformNode, AssetContainer } from "./babylon";
import { Game } from "../simulation";
import { mixer } from "./mixer";
import type { Library } from "./library";
import { random } from "../shared";

export function appearance(seed: number, id: number) {
  const r = random(seed ^ Math.imul(id + 11, 0x45d9f3b));
  const style = Math.floor(r() * 4);
  return { style, height: 0.962 + r() * 0.08, width: 0.94 + r() * 0.17 };
}
function figure(scene: Scene, asset: AssetContainer, g: Game, id: number) {
  const anchor = new TransformNode("neighbor", scene);
  const { style, width, height } = appearance(g.seed, id);
  anchor.metadata = { residentId: id, style };
  const entries = asset.instantiateModelsToScene((n) => n, false, {
    doNotInstantiate: true,
  });
  for (const root of entries.rootNodes) root.parent = anchor;
  for (const mesh of anchor.getChildMeshes()) {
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
  let relation = g.people.find((n) => n.id === id)!.relation,
    talking = -1;
  return {
    dispose() {
      entries.dispose();
      anchor.dispose();
    },
    draw({ n, x, z, yaw, moving }: Game["visiblePeople"][number]) {
      if (n.relation !== relation) {
        relation = n.relation;
        talking = g.time + 3.6;
      }
      const talk = g.time < talking || n.alert > 60;
      const dir = talk ? Math.atan2(g.p.x - x, g.p.z - z) : yaw;
      const delta = dir - anchor.rotation.y;
      anchor.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        (player.clock.last < 0
          ? 1
          : 1 - Math.exp(-scene.getEngine().getDeltaTime() / 105));
      anchor.position.set(x, groundHeight(x, z, g.room), z);
      const speed = g.room
        ? 0.72
        : Math.abs(Math.cos(g.time * 0.24 + n.id)) * 1.02;
      player.sample(
        talk ? "Talk" : moving ? "Walk" : "Idle",
        g.time + id * 0.27,
        speed / 1.62,
      );
    },
  };
}
export function neighbors(scene: Scene, g: Game, library: Library) {
  const live = new Map<number, ReturnType<typeof figure>>();
  const model = (id: number) =>
    "/resident" + appearance(g.seed, id).style + ".glb";
  return {
    ready: Promise.all(
      g.visiblePeople.map(({ n }) => library.request(model(n.id))),
    ),
    render() {
      const all = g.visiblePeople;
      for (const [id, actor] of live)
        if (!all.some(({ n }) => n.id === id)) {
          actor.dispose();
          live.delete(id);
        }
      for (const person of all) {
        const id = person.n.id;
        if (!live.has(id)) {
          const asset = library.get(model(id));
          if (!asset) continue;
          live.set(id, figure(scene, asset, g, id));
        }
        live.get(id)!.draw(person);
      }
    },
  };
}
