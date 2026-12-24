import { distance, Point, clamp, shuffle } from "../shared";
import radii from "../content/radii.json";
import { Building, canWalk } from "../world";
import { names } from "../content";
export type Stage =
  | "Healthy"
  | "Immune"
  | "Exposed"
  | "Incubating"
  | "Symptomatic"
  | "Changing"
  | "Transformed";
export function populate(blocks: Building[], r: () => number) {
  const animal = (
    id: number,
    room: number,
    x: number,
    z: number,
    breed: number,
  ) => ({
    command: "",
    stage: "Healthy" as Stage,
    source: -1,
    exposure: 0,
    next: 0,
    hit: 0,
    stun: 0,
    search: 0,
    last: { x: 0, z: 0 },
    oddSeen: false,
    stimulus: "",
    senses: [] as string[],
    responses: 0,
    observedAt: -100,
    clueUntil: 0,
    lastPat: -100,
    meals: 0,
    id,
    room,
    x,
    z,
    breed,
    home: room,
    owner: room,
    anchor: { x, z },
    yaw: 3.8,
    name: names[(id + Math.floor(r() * 5)) % names.length],
    age: 1 + Math.floor(r() * 12),
    scale: 0.89 + r() * 0.21,
    tint: 0.8 + r() * 0.2,
    personality: ["親人", "膽小", "好奇", "慵懶"][Math.floor(r() * 4)],
    prefer: breed === 8 ? 3 + Math.floor(r() * 2) : Math.floor(r() * 3),
    curious: r(),
    aggression: r(),
    social: r(),
    trust: 0,
    hp: 100,
    hunger: 64,
    energy: 86,
    fear: 0,
    goal: "Look",
    speed: 0,
    until: 0,
    memory: [] as string[],
    visits: 0,
    immune: false,
    level: 0,
  });
  const pets = [animal(0, -1, 6, 1, Math.floor(r() * 8))];
  pets[0].immune = true;
  pets[0].stage = "Immune";
  const houses = blocks.filter((b) => b.house);
  const first = shuffle(
    houses.filter((b) => b.q === 0),
    r,
  ).slice(0, 2);
  const order = [
    ...first,
    ...shuffle(
      houses.filter((b) => !first.includes(b)),
      r,
    ),
  ];
  const residents = order.map((b, j) => {
    const n = j < 4 ? 2 : j > 9 && j % 5 === 4 ? 0 : r() > 0.66 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = animal(
        pets.length,
        b.id,
        i ? 1 : -1,
        -1.5 + r() * 0.3,
        i === 1 && j > 3 ? 8 : (j + i) % 9,
      );
      if (!i && (j < 4 || r() < 0.17))
        a.level = j < 4 ? j + 1 : 1 + Math.floor(r() * 4);
      pets.push(a);
    }
    return {
      id: b.id,
      x: 0,
      z: 3,
      alert: 0,
      relation: 0,
      temper: 0.8 + r() * 0.6,
      state: "散步",
      away: false,
      eyes: 0,
      animals: pets.filter((a) => a.room === b.id).map((a) => a.id),
    };
  });
  const park = blocks.find((b) => b.kind === "公園")!;
  for (const x of [-1, 1])
    pets.push(
      animal(
        pets.length,
        -1,
        park.x + x,
        park.z,
        x === 1 ? 8 : Math.floor(r() * 8),
      ),
    );
  return { pets, residents };
}
export type Animal = ReturnType<typeof populate>["pets"][number];
export type Person = ReturnType<typeof populate>["residents"][number];
export function line(a: Point, b: Point, walk: (p: Point) => boolean) {
  const n = Math.ceil(distance(a, b) * 5);
  for (let j = 1; j < n; j++)
    if (
      !walk({ x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n })
    )
      return false;
  return true;
}
// Square navigation cells with shared edge portals. Use a direct segment where possible.
export function approach(
  a: Point & { breed?: number; scale?: number },
  target: Point,
  amount: number,
  blocks: Building[],
  room?: Building,
) {
  const clearance =
    a.breed === undefined ? 0.32 : radii[a.breed] * (a.scale ?? 1);
  const walk = (p: Point) => canWalk(p, blocks, room, clearance);
  let to = target;
  if (!line(a, target, walk)) {
    const start = { x: Math.round(a.x), z: Math.round(a.z) },
      seen = new Set<number>();
    const queue = [{ p: start, first: start }];
    for (let i = 0; i < queue.length && i < 1200; i++) {
      const { p, first } = queue[i];
      if (i && line(p, target, walk)) {
        to = first;
        break;
      }
      for (const [x, z] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = { x: p.x + x, z: p.z + z },
          id = next.x * 100 + next.z;
        if (seen.has(id) || !walk(next) || !line(i ? p : a, next, walk))
          continue;
        seen.add(id);
        queue.push({ p: next, first: i ? first : next });
      }
    }
  }
  const angle = Math.atan2(to.x - a.x, to.z - a.z),
    d = Math.min(amount, distance(a, to));
  const next = { x: a.x + Math.sin(angle) * d, z: a.z + Math.cos(angle) * d };
  if (walk(next) && line(a, next, walk)) Object.assign(a, next);
  return angle;
}
export function calm(
  a: Animal,
  person: Person | undefined,
  p: Point & { noise: number },
  t: number,
  night: boolean,
  blocks: Building[],
  room?: Building,
  friend?: Animal,
) {
  a.speed = 0;
  if (a.until > t) return;
  const d = distance(a, p),
    cycle = t * (0.23 + a.curious * 0.13) + a.id;
  let target: Point | undefined;
  if (a.fear > 0) {
    a.fear = clamp(a.fear - 1);
    a.goal = "Fear";
    target = a.anchor;
  } else if (d < 3 && p.noise > 4 && a.personality === "膽小") {
    a.goal = "Fear";
    target = { x: 0, z: 1 };
  } else if (a.trust >= 35 && d > 1.6 && d < 5) {
    a.goal = "Follow";
    target = p;
  } else if (d < 3) {
    a.goal = p.noise > 3 ? "Bark" : a.trust ? "Interact" : "Look";
    a.yaw = Math.atan2(p.x - a.x, p.z - a.z);
  } else if (a.energy < 18 || (night && a.personality === "慵懶")) {
    a.goal = "Sleep";
    a.energy += 0.12;
  } else if (Math.sin(cycle) > 0.4 || a.hunger > 90) {
    a.goal = "Walk";
    target =
      a.hunger > 90
        ? room
          ? { x: -1, z: -1 }
          : a.anchor
        : friend && a.social > 0.75
          ? friend
          : person && a.social < 0.22
            ? person
            : {
                x: a.anchor.x + Math.cos(cycle) * 1.25,
                z: a.anchor.z + Math.sin(cycle) * 1.25,
              };
    if (distance(a, target) < 0.5) {
      a.goal = a.hunger > 90 ? "Drink" : "Sit";
      target = undefined;
    }
  } else a.goal = Math.sin(cycle) < -0.7 ? "Sit" : "Idle";
  if (target) {
    a.speed = 1.15;
    a.yaw = approach(a, target, 0.115, blocks, room);
    a.energy = clamp(a.energy - 0.02);
  }
}
