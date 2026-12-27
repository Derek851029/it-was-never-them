import { errands, homes, omens, type Quest } from "../content/streets";
import { clamp, distance, random } from "../shared";
import { district, type Building } from "../world";
import type { Game } from "./index";
import { items } from "../content";
import { remember, type Animal } from "../ai";
// Keep static addresses separate from live prerequisites. No region content
// consumes the main RNG or rolls again at a visibility boundary.
export class Streets {
  private places: Building[] = [];
  private indexed = false;
  private index(g: Game) {
    if (this.indexed) return;
    const ferry = g.trip.address(g, "避難戶");
    for (let q = 0; q < 4; q++) {
      const houses = g.blocks.filter(
        (b) => b.q === q && b.house && b.id !== g.pets[1].home && b !== ferry,
      );
      for (let i = 0; i < 4; i++)
        this.places[i * 4 + q] = houses[(g.seed + q + i) % houses.length];
    }
    this.indexed = true;
  }
  location(g: Game, s: number | string) {
    if (typeof s === "string") return g.trip.address(g, s);
    this.index(g);
    return this.places[s];
  }
  complete(g: Game, q: Quest) {
    return g.trip.has("side-" + q.id);
  }
  current(g: Game, q: Quest) {
    if (
      g.trip.chapter < q.from ||
      this.complete(g, q) ||
      (q.needs && !g.trip.has("side-" + q.needs))
    )
      return;
    if (["pass", "nose"].includes(q.id) && !g.trip.has("camp")) return;
    const prefix = "side-" + q.id + "-";
    const i = q.steps.findIndex((_, n) => !g.trip.has(prefix + n));
    if (i < 0) return;
    const [place, label, text, action] = q.steps[i];
    const b = this.location(g, place);
    return {
      q,
      b,
      label,
      text,
      action,
      i,
      last: i === q.steps.length - 1,
      key: prefix + i,
    };
  }
  next(g: Game) {
    return errands.flatMap((q) => {
      const step = this.current(g, q);
      return step ? [step] : [];
    });
  }
  getAt(g: Game, id?: string) {
    if (!g.trip.chapter || g.trip.book.below) return;
    const site =
      g.room ?? g.door ?? g.blocks.find((b) => b.out && distance(g.p, b) < 5);
    if (!site || (!g.room && !site.out)) return;
    return this.next(g).find((t) => t.b === site && (!id || t.q.id === id));
  }
  field(g: Game) {
    const step = this.getAt(g);
    if (!step) return;
    return step.action === "drawer" && g.p.z < 2
      ? "往北牆尋找暗格"
      : step.label;
  }
  inspect(g: Game, id?: string) {
    if (g.end) return;
    const step = this.getAt(g, id);
    if (!step) return g.say("附近沒有新的委託");
    const { b, action, q, i, text, last, key } = step;
    let result = text;
    switch (action) {
      case "quiet":
        if (!g.p.low) return g.say("視線太高，蹲下才能看見。");
        break;
      case "dark":
        if (g.p.lamp) return g.say("先關掉手電筒。");
        break;
      case "drawer":
        if (g.p.z < 2) return g.say("沿走道靠近室內北牆的暗格。");
        break;
      case "picture":
        if (!g.photos.some((p) => p.room === b.id))
          return g.say("在這個房間按 P 拍一張照片，等相片存好。");
        break;
      case "lamp":
        if (!g.p.lamp) return g.say("需要手電筒。電池可在五金行找到。");
        break;
      case "water":
        if (!g.pack.take(5)) return g.say("需要一瓶飲用水，從超市或公園補給。");
        break;
      case "scent":
        if (!g.trails.includes(b.id))
          return g.say("先帶一隻夥伴到這裡，K 夥伴 → 搜尋。");
        break;
      case "signal":
        if (!g.refuge.has("radio")) return g.say("回住所用電池安裝雙向電台。");
        break;
      case "tune":
        if (g.trip.book.receiver < 2) return g.say("需要已校準的偵測器。");
        break;
      case "cat": {
        const cat = g.pets.at(-1)!;
        if (
          cat.stage === "Changing" ||
          cat.stage === "Transformed" ||
          cat.hp <= 0
        )
          result = "塑膠環落在水窪裡。志工交給我牠最後留下的爪印。";
        else {
          if (!g.fed.has(cat.id) && !cat.command)
            return g.say("找公園的虎斑 " + cat.name + "，餵貓飼料後再查看。");
          cat.fear = 0;
          cat.hp = clamp(cat.hp + 25);
          cat.attachment = clamp(cat.attachment + 24);
          cat.trust = clamp(cat.trust + 32);
          remember(cat, "解開束環");
        }
        break;
      }
    }
    const n = g.people.find((p) => p.id === b.id);
    if (n) {
      n.relation++;
      n.alert = clamp(n.alert - 24);
    }
    b.visited = true;
    const entry = q.name + " · " + (i + 1) + "　" + result;
    if (!g.trip.record(g, key, entry, b.name)) return;
    if (
      last &&
      g.trip.record(
        g,
        "side-" + q.id,
        q.name + "　結案。街坊送來了" + items[q.gift][0] + "。",
        b.name,
      )
    ) {
      if (!g.pack.add(q.gift)) g.story.storage[q.gift]++;
      g.say(result + "　取得" + items[q.gift][0]);
    }
  }
  // Region modifiers change contact exposure, never the requirement that an
  // infectious animal is actually present and unobstructed.
  pressure(g: Game, q: number) {
    if (g.trip.chapter < 3) return 1;
    const wave = (g.seed + g.date + (g.weather === "霧" ? 1 : 0)) % 4;
    return (
      (q === wave ? 1.4 : q === (wave + 2) % 4 ? 0.85 : 1) *
      (g.trip.has("plan-4-1") ? 0.8 : 1) *
      (g.trip.has("side-well") && q === 2 ? 0.75 : 1)
    );
  }
  factor(g: Game, a: Animal) {
    return this.pressure(g, g.blocks[a.room]?.q ?? district(a));
  }
  danger(g: Game, q: number) {
    const cases = g.pets.filter(
      (a) =>
        a.hp &&
        ["Transformed", "Changing", "Incubating", "Symptomatic"].includes(
          a.stage,
        ) &&
        (g.blocks[a.room]?.q ?? district(a)) === q,
    );
    return !g.discovered.size
      ? "未通報"
      : cases.length >= 3 || this.pressure(g, q) > 1
        ? "高風險"
        : cases.length
          ? "警戒"
          : "平穩";
  }
  watch(g: Game) {
    if (g.room || g.trip.chapter < 2 || g.end) return;
    for (const e of omens) {
      if (g.trip.chapter < e.from || g.trip.has("omen-" + e.id)) continue;
      const match =
        e.when === "夜" ? g.hour >= 19 || g.hour < 6 : g.weather === e.when;
      if (!match) continue;
      if (e.when === "夜" && !g.door?.house) continue;
      g.trip.record(g, "omen-" + e.id, e.text);
      if (e.when === "夜" && g.door) {
        const b = g.door;
        g.doorCall = { room: b.id, at: g.time, cat: false };
        g.nextDoorCall = g.time + 8;
      }
    }
  }
  // One draw per address and journey. Do not advance the animal or weather RNG.
  supplies(g: Game, b: Building) {
    if (g.end || b !== g.room || (!b.house && b.kind !== "住所")) return;
    const id = "cache-" + b.id;
    if (g.trip.has(id)) return g.say("已搜過" + b.name);
    const roll = random(g.seed ^ Math.imul(b.id + 1, 0x9e3779b1));
    const stock = [
      [5, 6],
      [7, 10],
      [7, 8],
      [0, 3],
    ][b.plan];
    const label = b.house ? homes[b.plan] : "住所";
    // Skip the correlated first draw of the linear congruential generator.
    roll();
    if (roll() >= 0.6)
      return g.trip.record(g, id, label + "裡沒有可用的物資。");
    const loot = stock[Math.floor(roll() * stock.length)];
    if (!g.pack.add(loot)) return g.say("背包已滿，這裡的物資先留著。");
    g.trip.record(g, id, label + "　找到" + items[loot][0]);
  }
}
