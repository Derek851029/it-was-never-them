import { inTent, canEnterTent, onAir } from "./families";
import { conversationLimit } from "./residents";
import { refugeSchema } from "./refuge";
import { validDraft } from "./investigations";
import { bookSchema } from "./campaign";
import { z } from "zod";
import { Game, marks } from "./index";
import { items, waterId } from "../content";
import { leadFor, leads } from "./relay";
import { random } from "../shared";
import { loadRoute, routeData } from "../ai/navigation";

const n = z.number().min(-1e10).max(1e10),
  nat = z.int().nonnegative().max(1e10),
  uint = nat.max(0xffffffff),
  stat = n.min(0).max(100),
  yes = z.boolean(),
  text = z.string().max(400),
  ratio = n.min(0).max(1),
  room = z.int().min(-1).max(31),
  id = nat.max(99),
  target = z.int().min(-1).max(99),
  point = z.object({ x: n.min(-60).max(60), z: n.min(-60).max(60) }),
  goods = z.array(nat.max(99999)).length(items.length);
const settings = z.object({
  sensitivity: n.min(0.2).max(3),
  fov: n.min(52).max(105),
  quality: z.literal([-1, 0, 0.55, 0.8, 1]),
  volume: ratio,
  ambient: ratio,
  music: ratio,
  sfx: ratio,
  bob: yes,
  shake: ratio,
  deadzone: ratio.max(0.38),
  hints: nat.max(2),
  blur: yes,
  day: n.min(8).max(60),
  difficulty: n.min(0.5).max(2),
});
const pet = point.extend({
  scout: room.default(-1),
  command: z.enum([
    "guard",
    "search",
    "",
    "follow",
    "home",
    "rest",
    "returning",
    "wait",
  ]),
  berth: point.optional(),
  stage: z.enum([
    "Healthy",
    "Immune",
    "Exposed",
    "Incubating",
    "Symptomatic",
    "Changing",
    "Transformed",
  ]),
  source: target,
  exposure: stat,
  next: n,
  hit: n,
  stun: n,
  listen: n,
  search: n,
  leaveAt: n.nonnegative().default(0),
  last: point,
  oddSeen: yes,
  stimulus: text,
  senses: z.array(text).max(4),
  responses: nat,
  observedAt: n,
  clueUntil: n,
  lastPat: n,
  meals: nat,
  thirst: stat,
  lonely: stat,
  ownerBond: stat,
  attachment: stat,
  caution: n,
  alertAt: n,
  intent: text,
  decide: n,
  destination: point,
  id,
  room,
  breed: nat.max(8),
  home: room,
  owner: room,
  anchor: point,
  yaw: n,
  name: text,
  age: nat,
  scale: n.min(0.5).max(2),
  tint: ratio,
  personality: text,
  prefer: nat.max(4),
  curious: ratio,
  aggression: ratio,
  social: ratio,
  trust: stat,
  hp: stat,
  hunger: stat,
  energy: stat,
  fear: stat,
  goal: text,
  speed: n,
  until: n,
  memory: z.array(text).max(25),
  visits: nat,
  immune: yes,
  level: nat.max(4),
});
const person = point.extend({
  id: room.min(0),
  title: text,
  background: text,
  evacuatedAt: n,
  talkingUntil: n,
  streetTime: n,
  streetX: n,
  streetZ: n,
  streetYaw: n,
  streetMoving: yes,
  alert: stat,
  relation: z.int(),
  temper: n,
  state: text,
  away: yes,
  eyes: n,
  animals: z.array(id).max(10),
});
const omen = z.enum([
  "gaze",
  "echo",
  "pipe",
  "knock",
  "absence",
  "brownout",
  "footsteps",
  "shutter",
]);
const event = point.extend({
  kind: omen,
  at: n,
  end: n,
  room,
  target,
  text,
  intensity: ratio,
});
const exposure = z.object({
  note: text,
  room,
  time: text,
  place: text,
  image: z
    .string()
    .max(230000)
    .regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/),
});
const story = z.object({
  storage: goods,
  level: nat.max(2),
  kills: nat,
  cool: n,
  pulseTarget: target,
  builtAt: n,
  collected: z.array(z.tuple([room, n.nullable()])).max(33),
  relay: z.object({
    code: z.array(nat.max(1)).length(3),
    selection: z.array(z.int().min(-1).max(1)).length(3),
    traced: yes,
    feedback: text,
    records: z.array(text).max(3),
  }),
});
const route = z.object({
  room,
  target: point,
  radius: ratio,
  path: z.array(point).max(400),
});
const data = z.object({
  refuge: refugeSchema.default(() => refugeSchema.parse({})),
  book: bookSchema.default(() => bookSchema.parse({})),
  seed: uint,
  config: settings,
  rng: uint,
  rain: uint,
  room,
  time: n.nonnegative(),
  minuteOffset: n.default(0),
  tick: nat,
  velocity: n,
  weather: z.enum(["晴", "陰", "雨", "霧"]),
  p: point.extend({
    y: n,
    yaw: n,
    pitch: n,
    hp: stat.positive(),
    hunger: stat,
    stamina: stat,
    noise: n,
    visibility: n,
    low: yes,
    lamp: yes,
  }),
  focus: target,
  wound: n,
  notice: n,
  message: text,
  nextDoorCall: n,
  doorCall: z.object({ room, at: n, cat: yes }).optional(),
  zones: z.array(nat.max(3)).max(4),
  blocks: z.array(nat.max(3)).length(32),
  shops: z.array(goods).length(32),
  pack: z.object({
    bag: goods,
    cash: nat,
    selected: nat.max(waterId),
    durability: nat.max(6),
    charge: stat,
  }),
  people: z.array(person).max(32),
  pets: z.array(pet).min(1).max(100),
  routes: z.array(route.nullable()).max(132),
  trails: z.array(room.min(1)).max(31).default([]),
  fed: z.array(id).max(100),
  discovered: z.array(id).max(100),
  evacuated: yes,
  notes: z.record(
    z.string().regex(/^[AB]\d{1,2}$/),
    z.object({
      name: text,
      mark: z.enum(marks),
      history: z.array(text).max(33),
    }),
  ),
  photos: z.array(exposure).max(16),
  broadcast: z.array(text).max(128),
  conversations: z
    .array(
      z.object({
        speaker: room.min(0),
        day: nat.positive(),
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        place: text,
        text,
      }),
    )
    .max(conversationLimit)
    .default([]),
  contacts: z
    .array(z.object({ id, source: id, at: n, room, distance: n }))
    .max(512),
  events: z
    .array(z.object({ id, source: target, at: n, stage: text }))
    .max(2048),
  director: z.object({
    roll: uint,
    next: n,
    quietUntil: n,
    recent: z.array(omen).max(3),
    history: z.array(event).max(24),
    active: event.optional(),
  }),
  story,
});
export type Snapshot = z.infer<typeof data>;
export function snapshot(g: Game): Snapshot {
  const s = g.story,
    relay = s.relay;
  return data.parse({
    refuge: g.refuge.state,
    book: g.trip.book,
    seed: g.seed,
    config: g.config,
    rng: g.r.state(),
    rain: g.rain.state(),
    room: g.local,
    time: g.time,
    minuteOffset: g.minuteOffset,
    tick: g.tick,
    velocity: g.velocity,
    weather: g.weather,
    p: g.p,
    focus: g.focus,
    wound: g.wound,
    notice: g.notice,
    message: g.message,
    nextDoorCall: g.nextDoorCall,
    doorCall: g.doorCall,
    zones: [...g.zones],
    blocks: g.blocks.map((b) => Number(b.seen) + 2 * Number(b.visited)),
    shops: g.shops,
    pack: g.pack,
    people: g.people,
    pets: g.pets,
    routes: [...g.pets, ...g.people].map(routeData),
    trails: g.trails,
    fed: [...g.fed],
    discovered: [...g.discovered],
    evacuated: g.evacuated,
    notes: g.notes,
    photos: g.photos,
    broadcast: g.broadcast.slice(0, 128),
    conversations: g.conversations,
    events: g.events,
    contacts: g.contacts,
    director: g.director.state(),
    story: {
      storage: s.storage,
      level: s.level,
      kills: s.kills,
      cool: s.cool,
      pulseTarget: s.pulseTarget,
      builtAt: s.builtAt,
      collected: [...s.collected].map(([k, v]) => [
        k,
        v === Infinity ? null : v,
      ]),
      relay: { ...relay, records: [...relay.records] },
    },
  });
}
export function restore(input: unknown) {
  const d = data.parse(input);
  const g = new Game(d.seed, d.config, {
    pets: d.pets.map((a) => ({ ...a, berth: a.berth })),
    residents: d.people,
    shops: d.shops,
    rng: d.rng,
  });
  const {
    story: s,
    room: local,
    pack,
    blocks,
    people,
    pets,
    routes,
    director,
    rain,
    zones,
    fed,
    discovered,
  } = d;
  const records = s.relay.records.map(leadFor);
  if (
    (d.book.below && g.blocks[local]?.kind !== "廢屋") ||
    (d.book.chapter > 0 &&
      (!g.blocks[pets[1]?.home]?.house ||
        pets[1]?.home !== people[0]?.id ||
        !pets[0]?.immune)) ||
    d.book.log.some((e) => e.at > d.time) ||
    (d.refuge.installed.length > 0 && !s.level) ||
    (d.refuge.installed.includes("scanner") && d.book.receiver !== 2) ||
    records.includes(-1) ||
    new Set(records).size !== records.length ||
    s.relay.code.some((v, i) => v !== g.story.relay.code[i] || !leads[i]) ||
    g.blocks[local]?.out ||
    !g.freeAt(d.p, local) ||
    people.length !== g.blocks.filter((b) => b.house).length ||
    new Set(people.map((p) => p.id)).size !== people.length ||
    d.conversations.some((c) => !g.blocks[c.speaker].house) ||
    people.some(
      (p) =>
        !g.blocks[p.id].house || p.animals.some((i) => pets[i]?.home !== p.id),
    ) ||
    pets.some(
      (a, i) =>
        (a.command === "search" && a.scout < 1) ||
        a.id !== i ||
        a.immune !== (a.stage === "Immune") ||
        a.source >= pets.length ||
        (a.home >= 0 &&
          !people.some((p) => p.id === a.home && p.animals.includes(i))) ||
        (a.command === "home" && a.room !== 0),
    ) ||
    [...fed, ...discovered].some((i) => !pets[i]) ||
    [...d.events, ...d.contacts].some(
      (e) => !pets[e.id] || e.source >= pets.length,
    ) ||
    routes.length !== pets.length + people.length
  )
    throw Error("旅程資料不一致");
  const {
    time,
    tick,
    velocity,
    weather,
    p,
    focus,
    wound,
    notice,
    message,
    nextDoorCall,
    doorCall,
    evacuated,
    notes,
    photos,
    broadcast,
    events,
    contacts,
  } = d;
  g.refuge.state = d.refuge;
  g.trip.book = d.book;
  const signals = new Set(d.book.log.map((e) => e.id));
  if (
    d.book.log.some(({ id }) => {
      const key = /^(voice|farewell|family)-(.+)$/.exec(id);
      if (!key) return false;
      const a = pets[Number(key[2])];
      return !a || String(a.id) !== key[2] || a.home < 0 || !onAir(g);
    }) ||
    g.pets.some((a) => {
      const reunited = signals.has("family-" + a.id);
      return (
        reunited !== inTent(g, a) ||
        (reunited &&
          (!signals.has("voice-" + a.id) ||
            signals.has("farewell-" + a.id) ||
            !canEnterTent(a) ||
            a.command !== "" ||
            a.scout !== -1 ||
            a.berth !== undefined))
      );
    })
  )
    throw Error("尋親紀錄不一致");
  if (
    d.book.draft.length &&
    (!validDraft(g.trip.investigation.sheet(g), d.book.draft) ||
      g.trip.investigation.solved(g) ||
      g.trip.investigation.done(g))
  )
    throw Error("手記草稿不一致");
  Object.assign(g, {
    conversations: d.conversations,
    minuteOffset: d.minuteOffset,
    time,
    tick,
    velocity,
    weather,
    p,
    focus,
    wound,
    notice,
    message,
    nextDoorCall,
    doorCall,
    evacuated,
    notes,
    photos,
    broadcast,
    events,
    contacts,
    room: g.blocks[local],
    rain: random(rain),
    zones: new Set(zones),
    trails: d.trails,
    fed: new Set(fed),
    discovered: new Set(discovered),
  });
  Object.assign(g.pack, pack);
  g.syncLampAndVisibility();
  if (g.pack.weight > 14.000001 || pack.bag.filter(Boolean).length > 11)
    throw Error("負重異常");
  blocks.forEach((v, i) =>
    Object.assign(g.blocks[i], { seen: !!(v & 1), visited: !!(v & 2) }),
  );
  const { relay, collected, ...progress } = s;
  Object.assign(g.story, progress, {
    collected: new Map(collected.map(([k, v]) => [k, v ?? Infinity])),
  });
  Object.assign(g.story.relay, relay, { records: new Set(relay.records) });
  g.director.resume({ ...director, active: director.active });
  [...g.pets, ...people].forEach((a, i) => {
    const r = routes[i];
    if (r) loadRoute(a, g.blocks, r);
  });
  g.trip.migrate(g);
  return g;
}
