import type { Game } from "./index";
import { random, distance, type Point } from "../shared";
import { type Animal } from "../ai";

type Omen =
  | "gaze"
  | "echo"
  | "pipe"
  | "knock"
  | "absence"
  | "brownout"
  | "footsteps"
  | "shutter";
const entries: Record<Omen, string> = {
  gaze: "你停下腳步。牠也停了，眼睛始終跟著你。",
  echo: "嘴明明沒動，卻有叫聲從背後傳來。",
  pipe: "鐵皮上傳來爪聲。雨水正從排水管落下。",
  knock: "空房裡有椅子拖過地板的聲音。",
  absence: "熟悉的門前只剩一雙拖鞋。信箱沒人清了。",
  brownout: "整排燈同時暗了一次，接著只亮起一半。",
  footsteps: "家裡傳來你的腳步聲，慢了半拍。",
  shutter: "隔壁的鐵門被風吹得直響。",
};
export type Encounter = Point & {
  kind: Omen;
  at: number;
  end: number;
  room: number;
  target: number;
  text: string;
  intensity: number;
};
export class Director {
  private roll;
  private next = 9;
  private quietUntil = 0;
  private recent: Omen[] = [];
  history: Encounter[] = [];
  active?: Encounter;
  constructor(seed: number) {
    this.roll = random(seed ^ 0x72bbde);
  }
  state() {
    return {
      roll: this.roll.state(),
      next: this.next,
      quietUntil: this.quietUntil,
      recent: this.recent,
      history: this.history,
      active: this.active,
    };
  }
  resume(data: ReturnType<Director["state"]>) {
    this.roll = random(data.roll);
    this.next = data.next;
    this.quietUntil = data.quietUntil;
    this.recent = data.recent;
    this.history = data.history;
    this.active = data.active;
  }
  danger(t: number) {
    this.quietUntil = t + 14;
    this.active = undefined;
  }
  get dim() {
    const event = this.active;
    return event && (event.kind === "brownout" || event.kind === "footsteps");
  }
  update(g: Game) {
    const time = g.time;
    if (
      this.active &&
      (this.active.end <= time || this.active.room !== g.local)
    )
      this.active = undefined;
    const near = g.near;
    if (
      near.some((a) => a.stage === "Changing" || a.hit || a.goal === "追獵") ||
      g.wound > time
    ) {
      this.danger(time);
      return;
    }
    if (time < this.next || time < this.quietUntil || this.active) return;
    this.next = time + 3;
    const phase = g.story.phase(g),
      night = g.hour >= 18 || g.hour < 6;
    if (!phase) return;
    const place = g.room ?? g.door,
      rain = g.weather === "雨",
      person = g.resident;
    const visible = near.filter(
      (a) =>
        distance(g.p, a) < 6 &&
        a.until <= time &&
        g.clear(a, g.p) &&
        a.stage !== "Transformed",
    );
    const animal = visible.find((a) => a.visits > 0) ?? visible[0];
    const candidates: { kind: Omen; weight: number; target?: Animal }[] = [];
    function add(kind: Omen, weight: number, target?: Animal) {
      candidates.push({ kind, weight, target });
    }
    if (animal) {
      add("gaze", animal.visits ? 4 : 2, animal);
      if (animal.visits || phase > 1) add("echo", night ? 4 : 1, animal);
    }
    if (place?.house) {
      const occupant = person ?? g.people.find((n) => n.id === place.id);
      if (!occupant || occupant.away) add("knock", phase + 1);
    }
    if (
      person?.away &&
      person.relation > 0 &&
      !this.history.some((e) => e.room === g.local && e.kind === "absence")
    )
      add("absence", 10);
    if (phase >= 3 && g.local === 0 && g.story.level) add("footsteps", 7);
    if (phase >= 2 || night) add("brownout", night ? 6 : 2);
    if (rain) add("pipe", 5);
    if (!g.room || place?.store) add("shutter", g.weather === "霧" ? 4 : 1);
    const pool = candidates.filter((c) => !this.recent.includes(c.kind));
    if (!pool.length) {
      if (this.recent.length > 1) this.recent.pop();
      return;
    }
    let pick = this.roll() * pool.reduce((v, c) => v + c.weight, 0);
    const chosen = pool.find((c) => (pick -= c.weight) <= 0) ?? pool[0];
    const { kind, target } = chosen;
    const behind = kind === "footsteps" || kind === "echo";
    const pos = behind
      ? { x: g.p.x - Math.sin(g.p.yaw) * 2, z: g.p.z - Math.cos(g.p.yaw) * 2 }
      : (target ??
        (g.room
          ? { x: 2, z: 3 }
          : (g.door?.door ?? { x: g.p.x + 4, z: g.p.z + 3 })));
    const intensity = Math.min(
      1,
      0.24 + phase * 0.095 + Number(night) * 0.12 + g.story.records.size * 0.04,
    );
    this.active = {
      kind,
      at: time,
      end: time + 3 + 2 * intensity,
      room: g.local,
      x: pos.x,
      z: pos.z,
      target: target?.id ?? -1,
      text: entries[kind],
      intensity,
    };
    this.history.unshift(this.active);
    this.history.length = Math.min(24, this.history.length);
    this.recent = [kind, ...this.recent.slice(0, 2)];
    this.next = time + 48 - 19 * intensity + this.roll() * 27;
  }
}
