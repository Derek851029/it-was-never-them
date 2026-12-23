import type { Game } from "./index";
import { Animal, approach, line } from "../ai";
import { clamp, distance } from "../shared";
import { empty } from "../gameplay";
import { changing } from "./outbreak";
import { items } from "../content";
export const names = ["午後", "回音", "裂變", "封城", "歸巢", "斷訊"];
export class Story {
  storage = empty();
  level = 0;
  records = new Set<string>();
  collected = new Map<number, number>();
  kills = 0;
  cool = 0;
  pulseTarget = -1;
  builtAt = 0;
  getAllies(g: Game) {
    return g.pets.filter((a) => a.command && !changing(a) && a.hp > 0);
  }
  phase(g: Game) {
    if (this.records.size === 3 && this.level >= 2) return 5;
    if (this.level && g.evacuated) return 4;
    if (
      g.events.some((e) => e.stage === "Incubating") ||
      (g.discovered.size && g.time > g.events[0].at + 30)
    )
      return 3;
    return g.discovered.size ? 2 : g.fed.size ? 1 : 0;
  }
  goal(g: Game) {
    const crew = this.getAllies(g);
    if (!g.discovered.size && g.pack.cash < 12 && !g.pack.bag[0])
      return "公園按 L 領取飼料。背包已滿可丟棄物品";
    if (!g.fed.size)
      return g.pack.bag[0]
        ? "靠近街狗按 R 觀察，再按 1 選飼料、G 餵食"
        : "青田里超市買狗飼料 → 找街狗按 R 觀察、G 餵食";
    if (!g.discovered.size)
      return "搜尋海棠里住宅。蹲下靠近，反覆 R 比對動作，再用 G 試探";
    if (!crew.length) return "找超市旁的狗。餵食與撫摸至信任 55，按 T 邀請";
    if (!this.level) return "到海棠里住所按 E，將住所改建成據點";
    if (!crew.some((a) => a.command === "home"))
      return "K 夥伴 → 返回據點，讓牠留在安全區";
    if (this.level < 2) return "到五金行按 L 搜集工具和鋁材，回住所升級接收器";
    const next = ["公園", "廢屋", "工廠"].find((k) => !this.records.has(k));
    if (next)
      return (
        "在" +
        next +
        "按 R 採樣　" +
        this.records.size +
        " / 3　·　據點可製作共振彈"
      );
    if (!this.kills && !g.pack.bag[11])
      return "回住所製作共振彈，或前往工廠按 L 搜集";
    if (!this.kills) return "V 查看目擊地點，面向怪物按 X 釋放兩次脈衝";
    return "前往南港里倉庫按 E 切斷訊號";
  }
  command(g: Game, a: Animal, order: string) {
    if (!a.command || changing(a)) return;
    if (order === "home" && !this.level) return g.say("先建立據點");
    if (order === "home") {
      a.room = 0;
      a.x = 0;
      a.z = 0;
      a.anchor = { x: 0, z: 0 };
    }
    if (order === "follow" && a.room !== g.local)
      return g.say("回到牠身邊才能召回");
    a.command = order;
    g.say(
      a.name +
        "　" +
        {
          wait: "原地等待",
          home: "返回據點",
          follow: "跟著你",
          rest: "伏下休息",
        }[order],
    );
  }
  ally(g: Game, a: Animal) {
    if (!a.command || changing(a) || a.until > g.time) return false;
    a.speed = 0;
    if (a.command !== "follow") {
      a.goal = a.command === "wait" ? "Sit" : "Sleep";
      a.energy = clamp(a.energy + 0.13);
      return true;
    }
    const danger = g.near.find((b) => changing(b) || g.clue(b));
    const d = distance(a, g.p);
    if (d < 1.62) {
      a.goal = danger ? "Bark" : "Interact";
      a.yaw = Math.atan2(g.p.x - a.x, g.p.z - a.z);
      return true;
    }
    a.goal = danger ? "Run" : "Follow";
    a.speed = d > 4 ? 6.8 : 3.6;
    a.yaw = approach(a, g.p, a.speed * 0.1, g.blocks, g.room);
    return true;
  }
  loot(g: Game) {
    const b = g.room ?? g.door;
    if (!b || b.house || b.kind === "住所")
      return g.say("在店面、公園或工業區搜尋");
    const ready = this.collected.get(b.id) ?? 0;
    if (ready > g.time)
      return g.say("暫時沒有新物資　" + Math.ceil(ready - g.time) + " 秒");
    const goods = !g.discovered.size
      ? [0, 0, 3]
      : b.kind === "五金行"
        ? [9, 10, 10, 7]
        : b.kind === "超市" || b.kind === "寵物店"
          ? [0, 0, 0, 3, 6, 5]
          : [10, 8, 6, 11, 11];
    const added = goods.filter((i) => g.pack.add(i));
    if (added.length) this.collected.set(b.id, g.time + 55);
    g.say(
      added.length
        ? "找到 " + added.map((i) => items[i][0]).join("、")
        : "背包已滿，回住所整理",
    );
  }
  store(g: Game, i: number, put: boolean) {
    if (g.local !== 0 || !this.level || i === 12) return;
    if (put && g.pack.take(i)) this.storage[i]++;
    else if (!put && this.storage[i] && g.pack.add(i)) this.storage[i]--;
    else g.say("空間或數量不足");
  }
  base(g: Game, action: string) {
    if (g.local !== 0) return;
    const b = g.pack;
    if (!this.level) {
      if (!g.discovered.size || !this.getAllies(g).length)
        return g.say("先調查異常，帶一位夥伴回來");
      this.level = 1;
      this.builtAt = g.time;
      return g.say("床鋪和物資櫃已清理完畢");
    }
    if (action === "休息") {
      g.p.hp = clamp(g.p.hp + 35);
      g.p.stamina = 100;
      g.p.hunger = clamp(g.p.hunger + 5);
      for (const a of this.getAllies(g))
        if (a.room === 0) {
          a.energy = 100;
          a.hp = clamp(a.hp + 25);
          a.fear = 0;
        }
      return g.say("包紮好了，夥伴也平靜下來");
    }
    if (action === "維修") {
      if (!b.take(10)) return g.say("需要一份鋁材");
      b.durability = 6;
      b.charge = 100;
      return g.say("工具和照明已修復");
    }
    if (!b.bag[9] || !b.durability || !b.bag[10])
      return g.say("需要可用的工具箱和一份鋁材");
    if (action === "升級" && this.level === 1) {
      this.level++;
      g.say("接收器鎖定三段回音，按 V 查看位置");
    } else if (action === "製作") {
      const original = b.bag[11];
      if (!b.add(11) || !b.add(11)) {
        b.bag[11] = original;
        return g.say("背包空間不足");
      }
      g.say("已裝填共振彈");
    } else return;
    b.take(10);
    b.durability--;
  }
  pulse(g: Game) {
    const candidates = g.near
      .filter(
        (a) =>
          a.stage === "Transformed" &&
          distance(a, g.p) < 6 &&
          line(a, g.p, (p) => g.walkable(p.x, p.z)) &&
          Math.cos(Math.atan2(a.x - g.p.x, a.z - g.p.z) - g.p.yaw) > 0.56,
      )
      .sort((a, b) => distance(a, g.p) - distance(b, g.p));
    const a =
      candidates.find((m) => m.id === this.pulseTarget && m.stun > g.time) ??
      candidates[0];
    if (!a || this.cool > g.time)
      return g.say("面向六公尺內的威脅，等待脈衝冷卻");
    if (!g.pack.take(11)) return g.say("缺少共振彈");
    a.hp = clamp(a.hp - (g.p.lamp ? 72 : 55));
    a.stun = g.time + 2.4;
    a.hit = 0;
    this.pulseTarget = a.hp ? a.id : -1;
    this.cool = g.time + 0.55;
    g.events.push({
      id: a.id,
      source: a.source,
      at: g.time,
      stage: a.hp ? "Stun" : "Neutralized",
    });
    if (!a.hp) this.kills++;
    g.say(a.hp ? "擊暈成功，趁現在再攻擊！" : "波形消失了");
  }
  action(g: Game, key: string) {
    const b = g.room ?? g.door;
    if (key === "t") {
      const a = g.target;
      if (!a || a.level || a.trust < 55 || changing(a))
        g.say("信任達 55，靠近動物再邀請");
      else {
        a.command = "follow";
        a.memory.push("加入");
        g.say(a.name + " 願意跟隨你　K 管理");
      }
      return true;
    }
    if (key === "x") {
      this.pulse(g);
      return true;
    }
    if (key === "l") {
      if (g.discovered.size || b?.kind === "公園") this.loot(g);
      else g.say("店家營業中，請到店內購買");
      return true;
    }
    if (
      key === "r" &&
      this.level >= 2 &&
      b &&
      ["公園", "廢屋", "工廠"].includes(b.kind)
    ) {
      this.records.add(b.kind);
      g.say(
        this.records.size === 3
          ? "是港口的仿聲實驗！訊號來自倉庫。"
          : "記錄到一段回音　" + this.records.size + " / 3",
      );
      return true;
    }
    if (key === "e" && g.local === 0) {
      g.panel = "住所";
      return true;
    }
    if (key === "e" && g.room?.kind === "倉庫") {
      if (
        this.phase(g) === 5 &&
        this.kills &&
        this.getAllies(g).some((a) => a.command === "home")
      )
        g.end = "天亮以前";
      else g.say(this.goal(g));
      return true;
    }
    return false;
  }
}
