import { Director } from "./director";
import { Story } from "./story";
import { hunt, spread, anomaly, rate, reveal } from "./outbreak";
import { Point } from "../shared";
import { clearSegment } from "../world";
import { populate, Animal } from "../ai";
import { Pack, stock } from "../gameplay";
import { items } from "../content";
import { life, interact, bond } from "./life";
import { random } from "../shared";
import { generate, canWalk, Building, district } from "../world";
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
  blur: false,
  day: 24,
  difficulty: 1,
};
export class Game {
  blocks: Building[];
  room?: Building;
  loaded = 0;
  zones = new Set<number>();
  weather = "晴";
  notice = 0;
  constructor(
    public seed: number,
    public config = { ...defaults },
  ) {
    this.blocks = generate(seed);
    this.director = new Director(seed);
    this.story = new Story(seed);
    this.r = random(seed ^ 1234);
    this.shops = this.blocks.map((b) => stock(b.kind, this.r));
    const { pets, residents } = populate(this.blocks, this.r);
    this.pets = pets;
    this.people = residents;
  }
  metrics = { fps: 0, meshes: 0, frameMs: 0, aiMs: 0 };
  story: Story;
  director: Director;
  rain = random(23);
  wound = 0;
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
  discovered = new Set<number>();
  freeAt(p: Point, id: number) {
    return canWalk(p, this.blocks, this.blocks[id]);
  }
  r;
  shops;
  people;
  pets;
  pack = new Pack();
  fed = new Set<number>();
  evacuated = false;
  notes: Record<string, { name: string; mark: string; history: string[] }> = {};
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
    for (const n of this.people) {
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
  get open() {
    return (
      this.room?.store &&
      !this.evacuated &&
      (this.room.kind === "便利店" || (this.hour >= 7 && this.hour < 22))
    );
  }
  purchase(id: number) {
    if (this.open && this.panel === "商店")
      this.say(this.pack.buy(this.goods, id));
  }
  use(id: number) {
    const b = this.pack;
    if (id <= 4) {
      b.selected = id;
      return this.say("已選 " + items[id][0]);
    }
    if (id === 12) {
      this.p.lamp = !this.p.lamp;
      return;
    }
    if (id > 8) return this.say("保留在背包，供特殊場合使用");
    if (!b.take(id)) return;
    if (id === 8) this.p.hp = clamp(this.p.hp + 45);
    else if (id === 7) b.charge = 100;
    else this.p.hunger = clamp(this.p.hunger - (id === 5 ? 14 : 42));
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
  special(a: Animal) {
    return this.story.ally(this, a) || hunt(this, a);
  }
  afterMeal(a: Animal) {
    if (a.level) reveal(this, a);
    a.energy = clamp(a.energy + 12);
    a.fear = clamp(a.fear - 8);
  }
  get hint() {
    const a = this.target;
    if (
      this.near.some(
        (b) => b.stage === "Transformed" && distance(b, this.p) < 6,
      )
    )
      return this.room
        ? "危險！　Q 離開　X 脈衝"
        : "危險！　Shift 奔跑　X 脈衝";
    if (this.room?.kind === "住所") return "E 住所管理　K 夥伴　Q 離開";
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
    if (a && (a.stage === "Changing" || a.stage === "Transformed"))
      return "危險！　Q 離開　Shift 奔跑";
    if (!this.room && this.neighbor) return "E 和街坊聊聊";
    if (!this.room && this.time < 10 && !a?.visits && !this.pack.bag[0])
      return "按住 W 走向超市　滑鼠轉向　E 進門";
    if (a)
      return (
        (this.choices.length > 1 ? "Z 切換　" : "") +
        a.name +
        " · " +
        bond(a) +
        " " +
        a.trust +
        "　R 觀察　G 餵食　H 撫摸" +
        (a.trust >= 55 && !a.command ? "　T 邀請" : "") +
        (this.room ? "　Q 離開" : "")
      );
    if (this.room) return "C 蹲下　R 觀察　E 交談　Q 離開";
    return "WASD 移動　E 進門　M 地圖　J 筆記　Esc 暫停";
  }
  get hour() {
    return (14 + (this.time * 0.4) / this.config.day) % 24;
  }
  get clock() {
    return (
      String(Math.floor(this.hour)).padStart(2, "0") +
      ":" +
      String(Math.floor(this.hour * 60) % 60).padStart(2, "0")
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
    for (const a of this.near) if (a.stage === "Transformed") a.hit = 0;
    Object.assign(
      this.p,
      b
        ? { x: 0, z: -4, yaw: 0 }
        : { ...this.room!.door, yaw: this.room!.dir === 1 ? Math.PI : 0 },
      { y: 0, pitch: 0.14 },
    );
    for (const a of this.story.getAllies(this))
      if (a.command === "follow" && a.room === this.local) {
        a.room = b?.id ?? -1;
        a.x = this.p.x;
        a.z = this.p.z + (b ? 1 : this.room!.dir * -1);
        a.anchor = { x: a.x, z: a.z };
      }
    this.focus = -1;
    this.director.active = undefined;
    this.room = b;
    if (b) b.visited = true;
    this.resetInput();
    this.notice = 0;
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
  panel = "";
  message = "WASD 移動　滑鼠轉向　C 蹲下　Shift 跑步";
  end = "";
  walkable(x: number, z: number) {
    return canWalk({ x, z }, this.blocks, this.room);
  }
  step(dt: number) {
    if (this.panel || this.end) return;
    this.time += dt;
    this.tick++;
    if (!this.room) this.zones.add(district(this.p));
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
    p.visibility = (p.low ? 0.32 : 1) + (p.lamp ? 0.45 : 0);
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
    if (p.lamp) {
      this.pack.charge = Math.max(0, this.pack.charge - dt * 0.28);
      if (!this.pack.charge) p.lamp = false;
    }
    if (this.tick % 60 === 0) spread(this);
    if (this.tick % 6 === 0) {
      const before = performance.now();
      this.director.update(this);
      life(this);
      this.metrics.aiMs = +(performance.now() - before).toFixed(3);
    }
    if (this.tick % 600 === 0)
      for (const a of this.pets) {
        a.hunger = clamp(a.hunger + 0.72);
        a.thirst = clamp(a.thirst + (a.command === "home" ? -5 : 1.25));
        a.lonely = clamp(
          a.lonely + a.social * 2 - (a.command === "follow" ? 3 : 0),
        );
        if (a.command === "home" || a.command === "rest")
          a.energy = clamp(a.energy + 3);
        if (a.command && a.hunger === 100 && !a.immune)
          a.hp = clamp(a.hp - 1, 1);
      }
    if (
      !this.evacuated &&
      this.tick % Math.round((this.config.day * 60 * 60) / 4) === 0
    )
      this.shops.forEach((s, j) =>
        stock(this.blocks[j].kind, this.r).forEach((v, i) => {
          if (v && s[i] < 8) s[i]++;
        }),
      );
    if (p.hp <= 0) this.end = "迷失霧港";
  }
  key(key: string) {
    if (key === "escape") this.panel = this.panel ? "" : "暫停";
    if (this.end) return;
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
    if (key === "q") return this.travel();
    if (/^[1-5]$/.test(key)) return this.use(Number(key) - 1);
    if (this.story.action(this, key)) return;
    if (key !== "e" || this.room || !this.door) interact(this, key);
    if (key === "e" && !this.room && this.door) {
      if (!this.door.out) this.travel(this.door);
      else this.door.visited = true;
    }
    if (key === "f") this.p.lamp = !this.p.lamp;
  }
}
