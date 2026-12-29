import { distance, Point, clamp, shuffle } from "../shared";
import { clearSegment } from "../world";
import { approach } from "./navigation";
export { approach, line } from "./navigation";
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
    scout: -1,
    berth: undefined as Point | undefined,
    stage: "Healthy" as Stage,
    source: -1,
    exposure: 0,
    next: 0,
    hit: 0,
    stun: 0,
    listen: 0,
    search: 0,
    leaveAt: 0,
    last: { x: 0, z: 0 },
    oddSeen: false,
    stimulus: "",
    senses: [] as string[],
    responses: 0,
    observedAt: -100,
    clueUntil: 0,
    lastPat: -100,
    meals: 0,
    thirst: 20 + ((id * 17) % 37),
    lonely: 26 + ((id * 9) % 31),
    ownerBond: room < 0 ? 0 : 55,
    attachment: 0,
    caution: 0,
    alertAt: 0,
    intent: "探索",
    decide: 0,
    destination: { x, z },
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
      title: ["林藥師", "吳伯伯", "阿良", "許店長", "小滿", "邱師傅"][b.id % 6],
      background: [
        "夜班藥師",
        "退休水電工",
        "送貨員",
        "雜貨店主",
        "動物志工",
        "港區技師",
      ][b.id % 6],
      evacuatedAt: -1,
      talkingUntil: 0,
      streetTime: 0,
      streetX: b.x,
      streetZ: b.door.z - b.dir * 1.55,
      streetYaw: Math.PI / 2,
      streetMoving: false,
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
export function remember(a: Animal, label: string) {
  if (a.memory.at(-1) === label) return;
  a.memory.push(label);
  if (a.memory.length > 24) a.memory.shift();
}
export function face(a: Animal, yaw: number, limit = 0.53) {
  const diff = yaw - a.yaw;
  a.yaw += clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -limit, limit);
}
export function steer(
  a: Animal,
  target: Point,
  speed: number,
  blocks: Building[],
  room?: Building,
) {
  const x = a.x,
    z = a.z;
  const next = approach(
    a,
    target,
    Math.min(speed, a.speed + 0.85) * 0.1,
    blocks,
    room,
  );
  a.speed = Math.hypot(a.x - x, a.z - z) * 10;
  if (a.speed > 0.01) face(a, next);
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
  if (a.until > t) {
    a.speed = 0;
    return;
  }
  const d = distance(a, p);
  const sees = d < 7 && clearSegment(a, p, blocks, room, 0.06);
  const startle =
    d < 3 && p.noise > 4 && a.trust < 30 && a.personality === "膽小";
  if (startle && t > a.caution) {
    a.caution = t + (a.memory.includes("被腳步嚇到") ? 16 : 9);
    a.fear = Math.max(a.fear, 22);
    remember(a, "被腳步嚇到");
  }
  const safe = a.anchor;
  const owner = person && !person.away ? person : undefined;
  const food = room ? { x: -1, z: -1.52 } : safe;
  const friendHere = friend && distance(a, friend) < 5;
  // Choose one intention and keep it until arrival or interruption. Immediate
  // threats and a familiar visitor can interrupt even a long-term routine.
  if (a.fear > 0) {
    a.fear = clamp(a.fear - (a.attachment > 25 ? 1.5 : 0.85));
    a.goal = "Fear";
    a.intent = "躲藏";
    a.decide = t;
    const cover = room ? { x: 0, z: 2.8 } : safe;
    if (distance(a, cover) > 0.36) steer(a, cover, 2.6, blocks, room);
    else a.speed = 0;
    return;
  }
  if (
    sees &&
    (a.attachment >= 10 || a.trust >= 35) &&
    d > 1.65 &&
    d < 5.8 &&
    t >= a.caution
  ) {
    a.goal = "Follow";
    a.intent = "親近";
    steer(a, p, 1.55, blocks, room);
    return;
  }
  if (sees && d < 3.1 && a.thirst < 94) {
    a.intent = a.trust ? "招呼" : "觀望";
    a.goal = p.noise > 3 ? "Bark" : a.trust ? "Interact" : "Look";
    face(a, Math.atan2(p.x - a.x, p.z - a.z));
    a.speed = 0;
    a.decide = t;
    return;
  }
  if (t >= a.decide) {
    const mood = (a.curious * 11 + a.id * 0.71 + Math.floor(t / 6) * 0.618) % 1;
    const options: [number, string, Point][] = [
      [a.thirst, "喝水", food],
      [a.hunger * 0.82, "找食物", food],
      [
        100 -
          a.energy +
          (night ? 38 : 0) +
          (a.personality === "慵懶" ? 14 : 0) +
          (100 - a.hp) * 0.65,
        "休息",
        safe,
      ],
      [
        a.lonely * 0.7 + (owner ? a.ownerBond * 0.38 : -30),
        "找主人",
        owner ?? safe,
      ],
      [
        a.lonely * 0.65 + (friendHere ? 26 : 0),
        "玩耍",
        friendHere ? friend : safe,
      ],
      [
        30 + 30 * a.curious + 24 * mood,
        "嗅聞",
        {
          x: safe.x + Math.cos(mood * 6.28) * 1.5,
          z: safe.z + Math.sin(mood * 6.28) * 1.5,
        },
      ],
      [54 - mood * 14, "放鬆", safe],
    ];
    const choice = options
      .filter((o) => canWalk(o[2], blocks, room))
      .sort((a, b) => b[0] - a[0])[0];
    a.intent = choice?.[1] ?? "放鬆";
    const dest = choice?.[2] ?? a;
    a.destination = { x: dest.x, z: dest.z };
    a.decide = t + 4 + mood * 4;
  }
  const goal = a.intent;
  if (
    distance(a, a.destination) >
    (["找主人", "玩耍"].includes(goal) ? 0.85 : 0.24)
  ) {
    a.goal = goal === "玩耍" ? "Run" : "Walk";
    steer(a, a.destination, a.goal === "Run" ? 2.7 : 1.15, blocks, room);
    a.energy = clamp(a.energy - 0.035);
    return;
  }
  a.speed = 0;
  if (goal === "喝水" || goal === "找食物") {
    a.goal = goal === "喝水" ? "Drink" : "Eat";
    if (room) face(a, Math.atan2(-1 - a.x, -1 - a.z));
    if (goal === "喝水") a.thirst = clamp(a.thirst - 2);
    else a.hunger = Math.max(55, a.hunger - 0.5);
  } else if (goal === "休息") {
    a.goal = "Sleep";
    a.energy = clamp(a.energy + 0.38);
  } else if (goal === "玩耍" || goal === "找主人") {
    a.goal = "Interact";
    a.lonely = clamp(a.lonely - 1);
    if (owner && distance(a, owner) < 1.1) {
      remember(a, "主人陪伴");
      a.fear = 0;
      a.ownerBond = clamp(a.ownerBond + 0.3);
    }
  } else a.goal = goal === "嗅聞" ? "Look" : night ? "Sit" : "Idle";
}
