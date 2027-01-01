import { inTent } from "./families";
import type { Conversation } from "./residents";
import { active, relationship } from "./team";
import { Streets } from "./streets";
import { Refuge } from "./refuge";
import { Campaign } from "./campaign";
import { Director } from "./director";
import { Story } from "./story";
import {
  hunt,
  leaveDoor,
  spread,
  anomaly,
  rate,
  reveal,
  changing,
} from "./outbreak";
import { Point } from "../shared";
import { clearSegment } from "../world";
import { populate, Animal } from "../ai";
import { Pack, stock, catalog, deliveryLabel, restock } from "../gameplay";
import { breeds, items, waterId } from "../content";
import { life, interact, bond, thirsty } from "./life";
import { random } from "../shared";
import { generate, canWalk, Building, zones, district } from "../world";
import { clamp, distance } from "../shared";
export const defaults = {
  sensitivity: 1,
  fov: 76,
  quality: 1,
  volume: 0.6,
  ambient: 0.5,
  music: 0.4,
  sfx: 0.8,
  bob: true,
  shake: 0.7,
  deadzone: 0.14,
  hints: 2,
  blur: false,
  day: 24,
  difficulty: 1,
};
export const marks = [
  "未調查",
  "需要進一步觀察",
  "可能正常",
  "可能異常",
  "已確認危險",
];
type Exposure = { note: string; room: number; time: string; place: string };
export class Game {
  blocks: Building[];
  room?: Building;
  loaded = 0;
  zones = new Set<number>();
  weather = "晴";
  notice = 0;
  doorCall?: { room: number; at: number; cat: boolean };
  nextDoorCall = 0;
  // A sound and its visible impacts share simulation time, never save data.
  knocking?: { at: number; pattern: "dog" | "echo" | "reply" };
  knock(pattern: NonNullable<Game["knocking"]>["pattern"] = "dog") {
    if (this.room) this.knocking = { at: this.time + 0.46, pattern };
  }
  constructor(
    public seed: number,
    public config = { ...defaults },
    restored?: ReturnType<typeof populate> & { shops: number[][]; rng: number },
  ) {
    this.blocks = generate(seed);
    this.director = new Director(seed);
    this.story = new Story(seed);
    this.r = random(restored?.rng ?? seed ^ 1234);
    this.shops =
      restored?.shops ?? this.blocks.map((b) => stock(b.kind, this.r));
    const { pets, residents } = restored ?? populate(this.blocks, this.r);
    this.pets = pets;
    this.people = residents;
  }
  get detail() {
    return this.config.quality === -1
      ? 0.55
      : this.config.quality || this.metrics.quality;
  }
  metrics = {
    quality: 0.8,
    fps: 0,
    meshes: 0,
    frameMs: 0,
    aiMs: 0,
    animMs: 0,
    cityMs: 0,
    simMs: 0,
    nav: undefined as
      { searches: number; ms: number; hits: number } | undefined,
  };
  streets = new Streets();
  refuge = new Refuge();
  trip = new Campaign();
  story: Story;
  director: Director;
  rain = random(23);
  wound = 0;
  // Presentation only. A lethal hit immediately closes gameplay and saving.
  fatalBite?: { id: number; progress: number };
  get falling() {
    return !!this.fatalBite && this.fatalBite.progress < 1;
  }
  events: { at: number; id: number; source: number; stage: string }[] = [];
  contacts: {
    id: number;
    source: number;
    room: number;
    at: number;
    distance: number;
  }[] = [];
  clear(a: Point, b: Point, room = this.local) {
    return clearSegment(a, b, this.blocks, this.blocks[room], 0.06);
  }
  broadcast: string[] = [];
  conversations: Conversation[] = [];
  discovered = new Set<number>();
  freeAt(p: Point, id: number) {
    return canWalk(p, this.blocks, this.blocks[id]);
  }
  r;
  shops;
  people;
  pets;
  pack = new Pack();
  trails: number[] = [];
  fed = new Set<number>();
  evacuated = false;
  notes: Record<string, { name: string; mark: string; history: string[] }> = {};
  photos: (Exposure & { image: string })[] = [];
  photoRequest?: Exposure;
  photograph(note = "") {
    if (this.panel || this.end) return;
    this.photoRequest = {
      note,
      room: this.local,
      time: this.clock,
      place:
        this.room?.name ?? this.door?.name ?? zones[district(this.p)] + "街道",
    };
  }
  savePhoto(request: Exposure, image: string) {
    if (request !== this.photoRequest || request.room !== this.local) return;
    this.photoRequest = undefined;
    if (!image) return;
    this.photos.unshift({ ...request, image });
    this.photos.length = Math.min(16, this.photos.length);
    if (!request.note) this.say("已拍攝 · 觀察筆記");
  }
  mark(id: string, mark: string) {
    if (
      this.panel === "觀察筆記" &&
      Object.hasOwn(this.notes, id) &&
      marks.includes(mark)
    )
      this.notes[id].mark = mark;
  }
  get resident() {
    return this.people.find((p) => p.id === this.room?.id);
  }
  isOut(id: number) {
    const h = this.hour;
    return (
      !this.evacuated &&
      this.weather !== "雨" &&
      this.weather !== "霧" &&
      ((h >= 8 && h < 11 && id % 4 === 3) ||
        (h >= 12 && h < 16 && id % 2 === 1) ||
        (h >= 17 && h < 19 && id % 4 === 0))
    );
  }
  get visiblePeople() {
    if (this.room) {
      const n = this.resident;
      return n && !n.away
        ? [{ n, x: n.x, z: n.z, yaw: n.eyes, moving: n.state !== "休息" }]
        : [];
    }
    const people = [];
    if (this.trip.has("camp")) {
      const lot = this.trip.address(this, "停車場"),
        id = this.trip.address(this, "避難戶").id;
      if (distance(this.p, lot) < 21) {
        const rescued = [this.people.find((n) => n.id === id)!, this.people[0]];
        for (const [i, n] of rescued.entries())
          people.push({
            n,
            x: lot.x + (i ? 2.2 : -2.2),
            z: lot.z - 2.1,
            yaw: Math.PI + (i ? 0.42 : -0.42),
            moving: false,
          });
      }
    }
    for (const n of this.people) {
      if (people.some((p) => p.n === n)) continue;
      if (n.evacuatedAt >= 0 || !this.isOut(n.id) || !this.blocks[n.id])
        continue;
      const x = n.streetX,
        z = n.streetZ;
      if (distance(this.p, { x, z }) < 21)
        people.push({ n, x, z, yaw: n.streetYaw, moving: n.streetMoving });
      if (people.length === 5) break;
    }
    return people;
  }
  get neighbor() {
    return this.visiblePeople.find((n) => distance(this.p, n) < 2.8)?.n;
  }
  get local() {
    return this.room?.id ?? -1;
  }
  get near() {
    return this.pets.filter(
      (a) => a.room === this.local && distance(a, this.p) < 22 && a.hp > 0,
    );
  }
  focus = -1;
  get choices() {
    return this.near
      .filter((a) => distance(a, this.p) < 3.2 && this.clear(a, this.p))
      .sort((a, b) => distance(a, this.p) - distance(b, this.p));
  }
  get target() {
    const choices = this.choices;
    return choices.find((a) => a.id === this.focus) ?? choices[0];
  }
  get goods() {
    return this.shops[this.local] ?? [];
  }
  get delivery() {
    return this.evacuated ? "" : deliveryLabel(this.minute);
  }
  get shopStatus() {
    if (!this.room?.store) return "";
    if (this.evacuated) {
      const { wait } = this.story.lootWindow(this, this.room);
      return (
        "居民已撤離 · " + (wait ? "再過 " + wait + " 秒可搜集" : "可搜集物資")
      );
    }
    return this.open
      ? this.delivery
      : "營業時間 07:00–22:00 · " + this.delivery;
  }
  get open() {
    return (
      this.room?.store &&
      !this.evacuated &&
      (this.room.kind === "便利店" || (this.hour >= 7 && this.hour < 22))
    );
  }
  purchase(id: number, n = 1) {
    if (!this.room?.store) return this.say("請先進入商店");
    if (!this.open) return this.say(this.shopStatus);
    if (this.panel !== "商店") return this.say("請先開啟購物介面");
    if (!catalog(this.room.kind).includes(id))
      return this.say("本店未販售此商品");
    this.say(this.pack.buy(this.goods, id, n));
  }
  discard(id: number, n = 1) {
    if (this.panel !== "背包" || id === 12) return;
    if (!this.pack.take(id, n)) return this.say("數量不足");
    this.say("已丟棄 " + items[id][0] + " × " + n);
  }
  drink() {
    if (this.panel !== "背包") return;
    if (!this.pack.take(waterId)) return this.say("需要飲用水");
    this.p.hunger = clamp(this.p.hunger - 14);
    this.say("喝了一瓶飲用水");
  }
  syncLampAndVisibility() {
    const { p, pack } = this;
    if (p.lamp && !pack.charge) {
      p.lamp = false;
      this.say(
        pack.bag[7]
          ? "手電筒沒電了，請在背包使用電池"
          : this.evacuated
            ? "手電筒沒電了，到五金行搜集電池"
            : "手電筒沒電了，可到超市或五金行買電池",
      );
    }
    p.visibility = (p.low ? 0.32 : 1) + (p.lamp ? 0.45 : 0);
  }
  use(id: number) {
    if (!Number.isInteger(id) || !items[id]) return;
    const b = this.pack;
    if (id <= waterId) {
      b.selected = id;
      if (id === waterId)
        return this.say("已選飲用水，靠近動物觀察後按 G 給水");
      return this.say("已選 " + items[id][0]);
    }
    if (id === 12) {
      this.p.lamp = !this.p.lamp;
      return this.syncLampAndVisibility();
    }
    if (id > 8) return this.say("保留在背包，供特殊場合使用");
    if (!b.take(id)) return;
    if (id === 8) this.p.hp = clamp(this.p.hp + 45);
    else if (id === 7) b.charge = 100;
    else this.p.hunger = clamp(this.p.hunger - 42);
    this.say("使用 " + items[id][0]);
  }
  clue(a: Animal) {
    return anomaly(this, a);
  }
  change(a: Animal) {
    return a.stage === "Changing"
      ? clamp(1 - (a.next - this.time) / rate.reveal, 0, 1)
      : a.stage === "Transformed"
        ? 1
        : 0;
  }
  special(a: Animal, near = this.near) {
    return this.story.ally(this, a) || hunt(this, a, near);
  }
  afterMeal(a: Animal) {
    if (a.level) reveal(this, a);
    a.energy = clamp(a.energy + 12);
    a.fear = clamp(a.fear - 8);
  }
  get tutor() {
    if (this.config.hints !== 2) return "";
    const a = this.target;
    if (a?.visits && thirsty(a))
      return (
        a.name +
        " 口渴了　" +
        (!this.pack.bag[waterId]
          ? "需要飲用水"
          : this.pack.selected === waterId
            ? "G 給水"
            : "在背包選飲用水")
      );
    if (this.discovered.size) return "";
    if (a && a.visits) {
      if (a.home >= 0 && this.fed.size && !a.responses)
        return "改變光線或蹲下，再觀察一次";
      if (!this.fed.size && this.pack.selected === waterId && !a.thirst)
        return a.name + " 已喝過水，請在背包選飼料";
      if (!this.fed.size && this.pack.bag[this.pack.selected])
        return "已認識" + a.name + "　G " + this.pack.feedLabel;
    }
    if (this.room?.store && this.open && !this.pack.bag[0] && !this.fed.size)
      return "E 購物　先買一份狗飼料";
    if (
      !this.room &&
      !this.door &&
      !this.neighbor &&
      !this.fed.size &&
      !this.pack.bag[0] &&
      !a?.visits
    )
      return distance(this.p, this.blocks[8].door) < 11 &&
        Math.cos(
          Math.atan2(
            this.blocks[8].x - this.p.x,
            this.blocks[8].door.z - this.p.z,
          ) - this.p.yaw,
        ) > 0.81
        ? "按住 W 走向超市　滑鼠轉向　E 進門"
        : "M 地圖　找青田里超市";
    return "";
  }
  get observation() {
    const a = this.target;
    if (!a || !a.visits || a.stage === "Changing" || a.stage === "Transformed")
      return "";
    return (
      breeds[a.breed] +
      " " +
      a.name +
      "  ·  " +
      bond(a) +
      " " +
      a.trust +
      "  ·  " +
      (a.hp < 50
        ? "負傷"
        : a.fear >= 40
          ? "受驚"
          : thirsty(a)
            ? a.hunger >= 65
              ? "飢餓、口渴"
              : "口渴"
            : a.hunger >= 65
              ? "飢餓"
              : a.energy < 30
                ? "疲倦"
                : "體力尚好")
    );
  }
  get field() {
    return this.trip.field(this) ?? this.streets.field(this);
  }
  get hint() {
    const a = this.target;
    if (this.near.some((b) => changing(b) && distance(b, this.p) < 6))
      return (
        (this.room ? "危險！Q 離開" : "危險！Shift 奔跑") +
        "　" +
        this.story.weaponHint(this)
      );
    const search =
      (this.room?.house || this.local === 0) && this.story.canLoot(this)
        ? "　L 搜集"
        : "";
    const tutor = this.tutor;
    if (tutor) return tutor + search;
    const task = this.field;
    if (task) return "B " + task + search + (this.room ? "　Q 離開" : "");
    if (this.room?.kind === "住所")
      return "E 住所管理　K 夥伴" + search + "　Q 離開";
    if (this.room?.kind === "倉庫") return "E 檢查訊號　Q 離開";
    if (this.room?.store)
      return this.open
        ? "E 購物　Q 離開"
        : this.evacuated
          ? "L 搜集　Q 離開"
          : "營業時間 07–22　Q 離開";
    if (this.door && !this.room && this.door.out)
      return "E 拜訪 " + this.door.name + "　L 搜集";
    if (this.door && !this.room)
      return "E " + this.door.name + " " + this.door.sign + "　R 場勘";
    if (!this.room && this.neighbor) return "E 和街坊聊聊";

    if (a)
      return (
        (this.choices.length > 1 ? "Z 切換　" : "") +
        (this.observation || a.name) +
        "　R 觀察　G " +
        this.pack.feedLabel +
        "　H 撫摸" +
        (a.trust >= 55 && !a.command ? "　T 邀請" : "") +
        search +
        (this.room ? "　Q 離開" : "")
      );
    if (this.room) return "C 蹲下　R 觀察　E 交談" + search + "　Q 離開";
    return this.config.hints === 2 && this.time < 14
      ? "WASD 移動　E 進門　M 地圖　J 筆記　Esc 暫停"
      : "";
  }
  minuteOffset = 0;
  private get worldMinutes() {
    return 14 * 60 + this.minuteOffset + (this.time * 24) / this.config.day;
  }
  private get minute() {
    // Fixed 1/60 steps accumulate a tiny floating-point error at boundaries.
    return Math.floor(this.worldMinutes + 1e-7);
  }
  setDayLength(day: number) {
    const now = this.worldMinutes;
    this.config.day = day;
    this.minuteOffset += now - this.worldMinutes;
  }
  get date() {
    return 1 + Math.floor(this.minute / 1440);
  }
  get safe() {
    return (
      !this.end &&
      this.p.hp > 0 &&
      this.p.hunger < 100 &&
      this.wound <= this.time &&
      !this.p.y &&
      !this.resident?.alert &&
      !this.near.some(
        (a) =>
          a.hit ||
          a.stage === "Changing" ||
          a.stage === "Transformed" ||
          a.stage === "Symptomatic",
      )
    );
  }
  get hour() {
    return ((this.worldMinutes + 1e-7) % 1440) / 60;
  }
  get clock() {
    return (
      String(Math.floor(this.minute / 60) % 24).padStart(2, "0") +
      ":" +
      String(this.minute % 60).padStart(2, "0")
    );
  }
  get door() {
    return this.blocks.find((b) => distance(b.door, this.p) < 2.65);
  }
  say(text: string) {
    this.message = text;
    this.notice = this.time + 3;
  }
  get prompt() {
    return this.notice > this.time
      ? this.message
      : this.director.active &&
          this.time - this.director.active.at < 2.8 &&
          !this.near.some((a) => a.hit)
        ? this.director.active.text
        : this.hint;
  }
  travel(b?: Building) {
    if (!b && !this.room) return;
    if (this.trip.book.below) {
      this.trip.book.below = false;
      if (!b) b = this.room;
    }
    const exit = this.room ?? b;
    if (exit)
      for (const a of this.near)
        if (a.stage === "Transformed") leaveDoor(this, a, exit);
    Object.assign(
      this.p,
      b
        ? { x: 0, z: -4, yaw: 0 }
        : { ...this.room!.door, yaw: this.room!.dir === 1 ? Math.PI : 0 },
      { y: 0, pitch: 0.14 },
    );
    this.focus = -1;
    this.director.active = undefined;
    this.doorCall = undefined;
    this.knocking = undefined;
    this.photoRequest = undefined;
    this.room = b;
    if (b) b.visited = true;
    this.resetInput();
    this.notice = 0;
    if (b?.id === 0 && this.story.level) {
      this.refuge.arrive(this);
      this.onCheckpoint?.();
    }
  }
  p = {
    x: 4,
    z: -1,
    y: 0,
    yaw: 0.79,
    pitch: 0.12,
    hp: 100,
    hunger: 0,
    stamina: 100,
    noise: 0,
    visibility: 1,
    low: false,
    lamp: false,
  };
  time = 0;
  tick = 0;
  velocity = 0;
  keys = new Set<string>();
  stick = { x: 0, z: 0, low: false, run: false, jump: false };
  resetInput() {
    this.keys.clear();
    Object.assign(this.stick, {
      x: 0,
      z: 0,
      low: false,
      run: false,
      jump: false,
    });
  }
  private currentPanel = "";
  onCheckpoint?: () => void;
  onPauseChange?: () => void;
  get panel() {
    return this.currentPanel;
  }
  set panel(value: string) {
    const changed = !!this.currentPanel !== !!value;
    const pause = value === "暫停" && value !== this.currentPanel;
    this.currentPanel = value;
    if (pause) this.onCheckpoint?.();
    if (changed) {
      if (value) this.resetInput();
      this.onPauseChange?.();
    }
  }
  message = "WASD 移動　滑鼠轉向　C 蹲下　Shift 跑步";
  end = "";
  walkable(x: number, z: number) {
    return canWalk({ x, z }, this.blocks, this.room);
  }
  step(dt: number) {
    if (this.panel || this.end) return;
    const minute = this.minute;
    this.time += dt;
    if (!this.evacuated && minute !== this.minute)
      restock(this.seed, this.blocks, this.shops, minute, this.minute);
    if (this.knocking && this.time - this.knocking.at > 4)
      this.knocking = undefined;
    this.tick++;
    if (!this.room) {
      this.zones.add(district(this.p));
      if (this.tick % 15 === 1)
        for (const b of this.blocks)
          if (
            !b.seen &&
            distance(this.p, b.door) < 12 &&
            this.clear(this.p, b.door)
          )
            b.seen = true;
    }
    if (this.tick % 5400 === 0)
      this.weather = ["晴", "陰", "雨", "霧"][
        (this.seed + this.tick / 5400) % 4
      ];
    const p = this.p,
      k = (s: string) => Number(this.keys.has(s));
    p.yaw += (k("arrowright") - k("arrowleft")) * dt * 2;
    p.pitch = clamp(
      p.pitch + (k("arrowdown") - k("arrowup")) * dt,
      -1.45,
      1.45,
    );
    const x = k("d") - k("a") + this.stick.x,
      z = k("w") - k("s") + this.stick.z,
      len = Math.hypot(x, z);
    p.low = this.stick.low || !!(k("c") || k("control"));
    const run =
      !p.low && (k("shift") || this.stick.run) && p.stamina > 1 && len;
    const speed = p.low ? 1.65 : run ? 6 : 3.6;
    p.stamina = clamp(p.stamina + dt * (run ? -12 : 7));
    p.hunger = clamp(p.hunger + dt * 0.063);
    if (p.hunger >= 100) p.hp -= dt * 0.6;
    p.noise = speed * Math.min(len, 1);
    if ((k(" ") || this.stick.jump) && p.y === 0) this.velocity = 4;
    this.stick.jump = false;
    this.velocity -= dt * 10;
    p.y = Math.max(0, p.y + this.velocity * dt);
    if (!p.y) this.velocity = 0;
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      move = (speed * dt) / Math.max(1, len);
    if (this.walkable(p.x + (x * c + z * s) * move, p.z))
      p.x += (x * c + z * s) * move;
    if (this.walkable(p.x, p.z + (z * c - x * s) * move))
      p.z += (z * c - x * s) * move;
    if (p.lamp) this.pack.charge = Math.max(0, this.pack.charge - dt * 0.28);
    this.syncLampAndVisibility();
    if (this.tick % 60 === 0) spread(this);
    if (this.tick % 6 === 0) {
      const before = performance.now();
      this.director.update(this);
      life(this);
      if (this.tick % 60 === 0) {
        this.trip.update(this);
        this.streets.watch(this);
      }
      this.metrics.aiMs = +(performance.now() - before).toFixed(3);
    }
    if (this.tick % 600 === 0) this.refuge.tend(this);
    if (this.tick % 600 === 0)
      // Feed the hungriest first without reordering the persistent entity IDs.
      for (const a of [...this.pets].sort((a, b) => b.hunger - a.hunger)) {
        if (inTent(this, a)) {
          a.hunger = clamp(a.hunger - 4);
          a.thirst = clamp(a.thirst - 5);
          a.lonely = clamp(a.lonely - 8);
          a.energy = clamp(a.energy + 4);
          continue;
        }
        if (a.command) {
          relationship(this, a);
          if (a.command === "home" || a.command === "rest")
            a.fear = clamp(a.fear - 6);
          if (a.command === "home" && a.hunger >= 55) {
            const food = [
              a.prefer,
              ...(a.breed === 8 ? [3, 4] : [0, 1, 2]),
            ].find((i) => this.story.storage[i] > 0);
            if (food !== undefined) {
              this.story.storage[food]--;
              a.hunger = clamp(a.hunger - 38);
              a.attachment = clamp(a.attachment + (food === a.prefer ? 3 : 1));
            }
          }
        }
        a.hunger = clamp(
          a.hunger + (this.trip.chapter && a.command ? 0.34 : 0.72),
        );
        a.thirst = clamp(
          a.thirst +
            (a.command === "home"
              ? -5
              : this.trip.chapter && a.command
                ? 0.36
                : 1.25),
        );
        a.lonely = clamp(a.lonely + a.social * 2 - (active(a) ? 3 : 0));
        if (a.command === "home" || a.command === "rest")
          a.energy = clamp(a.energy + 3);
        if (a.command && a.hunger === 100 && !a.immune)
          a.hp = clamp(a.hp - 1, 1);
      }
    if (p.hp <= 0) {
      p.hunger = 0;
      this.end = "迷失霧港";
      this.resetInput();
    }
  }
  key(key: string) {
    if (this.end) return;
    if (key === "escape") this.panel = this.panel ? "" : "暫停";
    if (key === "v" || key === "k")
      this.panel = this.panel ? "" : key === "v" ? "旅程" : "夥伴";
    if (key === "tab" || key === "j")
      this.panel = this.panel ? "" : key === "j" ? "觀察筆記" : "背包";
    if (key === "m") this.panel = this.panel ? "" : "地圖";
    if (this.panel) return;
    if (key === "z") {
      const choices = this.choices;
      this.focus =
        choices[(choices.indexOf(this.target) + 1) % choices.length]?.id ?? -1;
      this.notice = 0;
      return;
    }
    if (key === "n" && this.trip.chapter) return this.streets.inspect(this);
    if (key === "b" && this.trip.chapter)
      return this.trip.field(this)
        ? this.trip.inspect(this)
        : this.streets.inspect(this);
    if (key === "p") return this.photograph();
    if (key === "f") return this.use(12);
    if (key === "q") return this.travel();
    if (/^[1-6]$/.test(key)) return this.use(Number(key) - 1);
    if (this.story.action(this, key)) return;
    if (key !== "e" || this.room || !this.door) interact(this, key);
    if (key === "e" && !this.room && this.door) {
      if (!this.door.out) this.travel(this.door);
      else this.door.visited = true;
    }
  }
}
