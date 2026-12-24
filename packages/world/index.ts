import { distance, random, shuffle, type Point } from "../shared";
export const shops = ["超市", "寵物店", "五金行", "便利店"];
export const zones = ["海棠里", "青田里", "松川里", "南港里"];
export type Box = Point & { w: number; d: number };
export function generate(seed: number) {
  const r = random(seed);
  return zones.flatMap((zone, q) => {
    const names = shuffle(
      [
        "住宅",
        "住宅",
        "住宅",
        "住宅",
        ...[
          ["公園", "公寓", "住宅", "停車場"],
          ["住宅", "公寓", "住宅", "住宅"],
          ["五金行", "住宅", "廢屋", "便利店"],
          ["倉庫", "工廠", "公寓", "住宅"],
        ][q],
      ],
      r,
    );
    if (q === 1) names.splice(0, 2, "超市", "寵物店");
    if (!q) {
      const j = names.indexOf("住宅");
      names[j] = names[0];
      names[0] = "住所";
    }
    return names.map((kind, j) => {
      const x = (q % 2 ? 1 : -1) * (10 + (j % 4) * 10),
        dir = q < 2 ? 1 : -1,
        z = dir * (11 + Math.floor(j / 4) * 20);
      const id = q * 8 + j,
        house = kind === "住宅" || kind === "公寓",
        store = shops.includes(kind),
        out = kind === "公園" || kind === "停車場";
      const flip = r() > 0.5 ? 1 : -1;
      // A separate deterministic sequence keeps building placement, sign,
      // population, and story RNG consumption unchanged.
      const facade =
        (Math.abs(seed % 6) + q * 2 + j * 5 + Math.floor(j / 4)) % 6;
      const plan = house ? (Math.abs(seed % 4) + q + j) % 4 : 0;
      const objects = store
        ? [-1, 1].flatMap((s) =>
            [-2, 2].map((z) => ({ x: s * 3, z, w: 1.2, d: 3 })),
          )
        : [
            { x: flip * 2, z: 1, w: 0.22, d: 6 },
            { x: -flip * 3, z: 3, w: 3, d: 1.65 },
            { x: flip * 3.9, z: 2, w: 1.6, d: 3 },
            { x: -flip * 4, z: -2, w: 1.4, d: 2 },
          ];
      if (house || kind === "住所") {
        if (plan === 1) {
          objects[0] = { x: flip * 2, z: 2.42, w: 0.22, d: 4.64 };
          objects[1] = { x: -flip * 3.45, z: -2.55, w: 3, d: 1.65 };
          objects[3] = { x: -flip * 4.48, z: 1.41, w: 1.4, d: 2 };
        } else if (plan === 2) {
          objects[0] = { x: flip * 2.15, z: 0.9, w: 0.22, d: 4.2 };
          objects[1] = { x: -flip * 2.56, z: 1.37, w: 3, d: 1.65 };
          objects[2] = { x: flip * 4.2, z: 3.31, w: 1.6, d: 3 };
          objects[3] = { x: flip * 4.65, z: -2.85, w: 1.4, d: 2 };
        }
        if (plan === 3) {
          objects[0] = { x: flip * 2.14, z: -1.84, w: 0.22, d: 5.1 };
          objects[1] = { x: -flip * 3.32, z: 0.16, w: 3, d: 1.65 };
          objects[2] = { x: flip * 4, z: -2.51, w: 1.6, d: 3 };
          objects[3] = { x: flip * 3.72, z: 3.35, w: 1.4, d: 2 };
        }
        objects.push({ x: -flip * 3.72, z: 5.38, w: 3.87, d: 0.9 });
      }
      const props: Box[] =
        kind === "停車場"
          ? [-3, 0, 3].map((dx) => ({ x: x + dx, z: z + dir, w: 1.87, d: 4 }))
          : kind === "公園"
            ? [-3, 3].flatMap((dx) =>
                [2, -3, 0].map((dz) => ({
                  x: x + dx,
                  z: z + dz * dir,
                  w: dz ? 0.3 : 2,
                  d: dz ? 0.3 : 0.6,
                })),
              )
            : [];
      if (!out && !store && id % 2)
        props.push({ x: x - 2 * dir, z: z - dir * 7.36, w: 1.55, d: 0.48 });
      return {
        x,
        z,
        props,
        id,
        q,
        zone,
        kind,
        store,
        house,
        out,
        objects,
        facade,
        plan,
        dir,
        door: { x, z: z - dir * 6.65 },
        w: 8 + r(),
        d: 12,
        h: kind === "公寓" ? 17 : 6 + r() * 5,
        sign: house
          ? ["狗鈴", "貓牌", "當心有狗", "", "", ""][Math.floor(r() * 6)]
          : "",
        name: zone + (house ? " " + (j + 1) + " 號" : kind),
        visited: false,
        seen: false,
      };
    });
  });
}
export type Building = ReturnType<typeof generate>[number];
export function district(p: Point) {
  return Number(p.x > 0) + 2 * Number(p.z < 0);
}
export function visible(p: Point, buildings: Building[], room?: Building) {
  return room ? [room] : buildings.filter((b) => distance(b, p) < 55);
}
export function blocked(p: Point, b: Box, pad = 0.32) {
  return (
    Math.abs(p.x - b.x) < b.w / 2 + pad && Math.abs(p.z - b.z) < b.d / 2 + pad
  );
}
// Cache static obstacles per world. Weak keys release the grid on session teardown.
const streetIndex = new WeakMap<Building[], Map<number, Box[]>>();
function nearby(p: Point, buildings: Building[]) {
  let grid = streetIndex.get(buildings);
  if (!grid) {
    grid = new Map();
    for (const b of buildings)
      for (const box of b.out ? b.props : [b, ...b.props]) {
        for (
          let i = Math.floor((box.x - box.w / 2 - 0.32) / 5);
          i <= Math.floor((box.x + box.w / 2 + 0.32) / 5);
          i++
        )
          for (
            let j = Math.floor((box.z - box.d / 2 - 0.32) / 5);
            j <= Math.floor((box.z + box.d / 2 + 0.32) / 5);
            j++
          ) {
            const key = i * 1000 + j;
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key)!.push(box);
          }
      }
    streetIndex.set(buildings, grid);
  }
  return grid.get(Math.floor(p.x / 5) * 1000 + Math.floor(p.z / 5));
}
export function canWalk(
  p: Point,
  buildings: Building[],
  room?: Building,
  pad = 0.32,
) {
  if (room)
    return (
      Math.max(Math.abs(p.x), Math.abs(p.z)) < 5.63 &&
      !room.objects.some((b) => blocked(p, b, pad))
    );
  return (
    Math.max(Math.abs(p.x), Math.abs(p.z)) < 47 &&
    !nearby(p, buildings)?.some((b) => blocked(p, b, pad))
  );
}

// Intersect the swept centre with expanded colliders, including corners that
// a sampled line can miss. Tangency is allowed, as it is in blocked().
const colliders = new WeakMap<Building[], Box[]>();
export function clearSegment(
  a: Point,
  b: Point,
  blocks: Building[],
  room?: Building,
  pad = 0.32,
) {
  let boxes = room?.objects ?? colliders.get(blocks);
  if (!boxes) {
    boxes = blocks.flatMap((v) => (v.out ? v.props : [...v.props, v]));
    colliders.set(blocks, boxes);
  }
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const box of boxes) {
    const x = box.x - a.x,
      z = box.z - a.z,
      w = box.w / 2 + pad,
      d = box.d / 2 + pad;
    if (
      Math.max(0, dx) <= x - w ||
      Math.min(0, dx) >= x + w ||
      Math.max(0, dz) <= z - d ||
      Math.min(0, dz) >= z + d
    )
      continue;
    if (!dx || !dz) return false;
    const x1 = (x - w) / dx,
      x2 = (x + w) / dx,
      z1 = (z - d) / dz,
      z2 = (z + d) / dz;
    if (
      Math.max(Math.min(x1, x2), Math.min(z1, z2), 0) <
      Math.min(Math.max(x1, x2), Math.max(z1, z2), 1)
    )
      return false;
  }
  return true;
}
