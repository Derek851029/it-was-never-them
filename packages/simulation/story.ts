import { allows } from "./team";
import { Relay } from "./relay";
import type { Game } from "./index";
import type { Building } from "../world";
import { companion, berth } from "./companions";
import { Animal, remember } from "../ai";
import { clamp, distance } from "../shared";
import { empty } from "../gameplay";
import { changing } from "./outbreak";
import { items } from "../content";
export const names = ["午後", "回音", "裂變", "封城", "歸巢", "斷訊"];
export class Story {
  storage = empty();
  level = 0;
  relay: Relay;
  constructor(seed: number) {
    this.relay = new Relay(seed);
  }
  get records() {
    return this.relay.records;
  }
  ready(g: Game) {
    return (
      (!g.trip.chapter ||
        (g.trip.chapter === 5 && g.trip.investigation.done(g))) &&
      this.phase(g) === 5 &&
      !!(this.kills || this.relay.traced) &&
      this.sheltered(g).length > 0
    );
  }

  collected = new Map<number, number>();
  kills = 0;
  cool = 0;
  pulseTarget = -1;
  builtAt = 0;
  getAllies(g: Game) {
    return g.pets.filter((a) => a.command && !changing(a) && a.hp > 0);
  }
  sheltered(g: Game) {
    return this.getAllies(g).filter(
      (a) => a.command === "home" && a.room === 0,
    );
  }
  epilogue(g: Game) {
    const animal = this.sheltered(g)[0];
    if (g.end !== "天亮以前" || !animal) return "";
    const silence = this.kills
      ? "最後一道脈衝散去。你拔掉傳聲器，整座港口第一次安靜下來。"
      : "你把錄下的叫聲送回天線。傳聲器一支接一支地靜了，巷子裡的回音終於斷了。";
    return (
      silence +
      "天快亮時，你剛走到住所門口，" +
      animal.name +
      "就認出了你的腳步。"
    );
  }
  phase(g: Game) {
    if (this.records.size === 3 && this.level >= 2) return 5;
    if (this.level && g.evacuated) return 4;
    if (
      g.events.some((e) => e.stage === "Incubating") ||
      (g.discovered.size && g.time > (g.events[0]?.at ?? g.time) + 30)
    )
      return 3;
    return g.discovered.size ? 2 : g.fed.size ? 1 : 0;
  }
  goal(g: Game) {
    return this.objective(g).detail;
  }
  objective(g: Game) {
    const goal = g.trip.objective(g);
    if (goal) return goal;
    const crew = this.getAllies(g);
    if (!g.discovered.size && g.pack.cash < 12 && !g.pack.bag[0])
      return {
        title: "緊急補給",
        detail: "公園按 L 領取飼料。背包已滿可丟棄物品",
      };
    if (!g.fed.size)
      return {
        title: "第一次餵食",
        detail: g.pack.bag[0]
          ? "靠近街狗按 R 觀察，再按 1 選飼料、G 餵食"
          : "青田里超市買狗飼料 → 找街狗按 R 觀察、G 餵食",
      };
    if (!g.discovered.size)
      return {
        title: "追查回音",
        detail: "海棠里傳來回音。觀察後改變光線或腳步，再比對反應",
      };
    if (!crew.length)
      return {
        title: "邀請夥伴",
        detail: "找超市旁的狗。餵食與撫摸至信任 55，按 T 邀請",
      };
    if (!this.level)
      return {
        title: "建立據點",
        detail: "到海棠里住所按 E，將住所改建成據點",
      };
    if (
      !this.sheltered(g).length &&
      !crew.some((a) => a.command === "returning")
    )
      return { title: "安置夥伴", detail: "K 夥伴 → 返回據點，讓牠留在安全區" };
    if (this.level < 2)
      return {
        title: "升級接收器",
        detail: "到五金行按 L 搜集工具和鋁材，回住所升級接收器",
      };
    const next = this.relay.missing;
    if (next)
      return {
        title: "比對訊號",
        detail:
          next.label +
          " · " +
          next.places.join(" 或 ") +
          " 按 R 採樣　" +
          this.records.size +
          " / 3",
      };
    if (!this.kills && !this.relay.traced)
      return {
        title: "取得異變證據",
        detail: "面向已變形的生物，按 R 錄音或用 X 脈衝反擊",
      };
    if (!this.sheltered(g).length)
      return { title: "確認安置", detail: "夥伴正在返家。K 查看位置" };
    return { title: "切斷訊號", detail: "前往南港里倉庫按 E 切斷訊號" };
  }
  command(g: Game, a: Animal, order: string) {
    if (!a.command || changing(a)) return;
    if (order === "home" && !this.level) return g.say("先建立據點");
    if (
      !["follow", "guard", "search", "rest", "wait", "home"].includes(order) ||
      a.hp <= 0
    )
      return;
    if (order === "home" && a.command === "home") return;
    const why = allows(g, a, order);
    if (why) return g.say(why);
    if (order !== "search") a.scout = -1;
    a.berth = order === "home" ? berth(g, a) : undefined;
    a.command = order === "home" ? "returning" : order;
    g.say(
      a.name +
        "　" +
        {
          guard: "保持警戒",
          search: "循跡搜尋",
          wait: "原地等待",
          home: "返回據點",
          follow: "跟著你",
          rest: "伏下休息",
        }[order],
    );
  }
  ally(g: Game, a: Animal) {
    return companion(g, a);
  }
  canLoot(g: Game) {
    const b = g.room ?? g.door;
    if (!b) return false;
    if (b.house || b.kind === "住所")
      return !!g.room && !g.trip.has("cache-" + b.id);
    // Scrap for the first receiver is a quest pickup, separate from sales.
    if (b.store)
      return (
        g.evacuated ||
        (b.kind === "五金行" && !!g.discovered.size && this.level === 1)
      );
    return !!g.discovered.size || b.kind === "公園";
  }
  lootWindow(g: Game, b: Building) {
    const firstAid = !g.discovered.size && !g.evacuated;
    const key = firstAid ? -1 : b.id;
    const ready = this.collected.get(key) ?? 0;
    const stranded = firstAid && !g.pack.bag[0] && g.pack.cash < 12;
    const lostTools =
      b.kind === "五金行" &&
      !firstAid &&
      this.level === 1 &&
      ((!g.pack.bag[9] && !this.storage[9]) ||
        (!g.pack.bag[10] && !this.storage[10]));
    // Old saves treated a looted convenience store as permanently empty.
    const wait =
      (b.store && ready === Infinity) || stranded || lostTools
        ? 0
        : Math.max(0, Math.ceil(ready - g.time - 1e-7));
    return { key, firstAid, wait };
  }
  loot(g: Game) {
    const b = g.room ?? g.door;
    if (!b) return g.say("進入住宅，或在店面、公園和工業區搜尋");
    if (b.house || b.kind === "住所") {
      if (!g.room) return g.say("先進屋再搜集物資");
      return g.streets.supplies(g, b);
    }
    if (!this.canLoot(g))
      return g.say(
        !b.store
          ? "這裡暫時沒有可搜集的物資"
          : g.room && !g.open
            ? g.shopStatus
            : "居民尚未撤離，請在營業時間購買",
      );
    const { key, firstAid, wait } = this.lootWindow(g, b);
    if (wait === Infinity)
      return g.say("這裡已搜過。五金行拆料，超市與公園有救急物資");
    if (wait) return g.say("暫時沒有新物資　" + wait + " 秒");
    const goods = firstAid
      ? [0, 0, 3]
      : b.kind === "五金行"
        ? [9, 10, 10, 7]
        : b.store || b.kind === "公園"
          ? [0, 0, 0, 3, 6, 5]
          : b.kind === "工廠"
            ? [10, 8, 11, 11]
            : b.kind === "廢屋"
              ? [10, 8, 6]
              : [10, 6, 5];
    const repeat = this.collected.has(key);
    // Public feeding stations and salvage keep a stranded run recoverable.
    const supply = firstAid || b.store || b.kind === "公園";
    const stock =
      repeat && b.kind === "五金行"
        ? [...(!g.pack.bag[9] && !this.storage[9] ? [9] : []), 10, 7]
        : repeat && !firstAid
          ? [0, 0, 3, 5, 6]
          : goods;
    const added = stock.filter((i) => g.pack.add(i));
    if (added.length)
      this.collected.set(
        key,
        supply ? g.time + (firstAid ? 90 : 180) : Infinity,
      );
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
      if (action !== "建立") return;
      if (!g.discovered.size || !this.getAllies(g).length)
        return g.say("先調查異常，帶一位夥伴回來");
      this.level = 1;
      g.trip.complete(g, "base");
      this.builtAt = g.time;
      return g.say("床鋪和物資櫃已清理完畢");
    }
    if (action === "休息") {
      if (
        g.p.hp >= 100 &&
        g.p.stamina >= 99 &&
        !this.getAllies(g).some(
          (a) => a.room === 0 && (a.fear || a.hp < 100 || a.energy < 90),
        )
      )
        return g.say("現在不需要包紮");
      if (!b.take(5)) return g.say("需要一瓶飲用水，公園有救急物資");
      g.p.hp = clamp(g.p.hp + (g.refuge.has("clinic") ? 65 : 35));
      g.p.stamina = 100;
      g.p.hunger = clamp(g.p.hunger + 5);
      for (const a of this.getAllies(g))
        if (a.room === 0) {
          a.energy = 100;
          a.hp = clamp(a.hp + (g.refuge.has("clinic") ? 55 : 25));
          a.fear = 0;
        }
      return g.say("包紮好了，夥伴也平靜下來");
    }
    if (action === "維修") {
      if (!b.bag[9]) return g.say("先找工具箱");
      if (!b.take(10)) return g.say("需要一份鋁材");
      b.durability = 6;
      b.charge = 100;
      return g.say("工具和照明已修復");
    }
    if (!b.bag[9] || !b.durability || !b.bag[10])
      return g.say("需要可用的工具箱和一份鋁材");
    if (action === "升級" && this.level === 1) {
      this.level++;
      g.trip.complete(g, "upgrade");
      g.say("接收器已啟動。三組回音都能從不同地點比對，按 V 查看");
    } else if (action === "製作") {
      const original = b.bag[11];
      if (!b.add(11, g.refuge.has("bench") ? 3 : 2)) {
        b.bag[11] = original;
        return g.say("背包空間不足");
      }
      g.say("已裝填共振彈");
    } else return;
    b.take(10);
    b.durability--;
  }
  // A warning during the transformation is useful, but the fire prompt
  // must use the same stage, range, direction and sight checks as a shot.
  private aim(g: Game) {
    const visible = g.near
      .filter(
        (a) =>
          changing(a) &&
          distance(a, g.p) < 6 &&
          g.clear(a, g.p) &&
          Math.cos(Math.atan2(a.x - g.p.x, a.z - g.p.z) - g.p.yaw) > 0.56,
      )
      .sort((a, b) => distance(a, g.p) - distance(b, g.p));
    const candidates = visible.filter((a) => a.stage === "Transformed");
    const target =
      candidates.find((m) => m.id === this.pulseTarget && m.stun > g.time) ??
      candidates[0];
    return { target, forming: visible.find((a) => a.stage === "Changing") };
  }
  weaponHint(g: Game) {
    if (this.cool > g.time) return "脈衝冷卻中";
    const { target, forming } = this.aim(g);
    if (!target && forming) return "變形中，先拉開距離";
    const count = g.pack.bag[11];
    if (!count) return "脈衝無彈藥";
    return target ? "X 脈衝擊暈 × " + count : "脈衝需面向 6 公尺內的怪物";
  }
  pulse(g: Game) {
    if (this.cool > g.time) {
      g.say("脈衝冷卻中");
      g.notice = this.cool;
      return;
    }
    const { target: a, forming } = this.aim(g);
    if (!a) {
      if (forming) {
        g.say("變形中，等牠成形再發脈衝");
        g.notice = Math.min(g.time + 1, forming.next);
      } else {
        g.say("脈衝可擊暈怪物，面向 6 公尺內的變形目標");
        if (g.near.some(changing)) g.notice = g.time + 0.65;
      }
      return;
    }
    if (!g.pack.take(11)) return g.say("缺少共振彈，去工廠搜集或回據點製作");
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
    if (!a.hp) {
      a.speed = 0;
      a.leaveAt = a.search = 0;
      a.goal = "倒地";
      this.kills++;
      g.trip.complete(g, "evidence");
    }
    const rounds = g.pack.bag[11];
    g.say(
      (a.hp
        ? rounds
          ? "擊暈 2.4 秒，再發脈衝可擊退"
          : "擊暈 2.4 秒，快跑！"
        : "已擊退怪物") +
        "　共振彈 × " +
        rounds,
    );
    if (a.hp) g.notice = a.stun;
  }
  action(g: Game, key: string) {
    const b = g.room ?? g.door;
    if (key === "t") {
      const a = g.target;
      if (!a || a.level || a.trust < 55 || changing(a))
        g.say("信任達 55，靠近動物再邀請");
      else {
        if (a.command) {
          this.command(g, a, "follow");
          return true;
        }
        const why = allows(g, a, "follow");
        if (why) {
          g.say(why);
          return true;
        }
        a.command = "follow";
        remember(a, "加入");
        g.trip.complete(g, "recruit");
        g.trip.update(g);
        g.say(a.name + " 願意跟隨你　K 管理");
      }
      return true;
    }
    if (key === "x") {
      this.pulse(g);
      return true;
    }
    if (key === "l") {
      this.loot(g);
      return true;
    }
    if (key === "r") {
      if (this.relay.trace(g)) return true;
      if (this.level >= 2 && b && this.relay.sample(g, b.kind)) return true;
    }
    if (key === "e" && g.local === 0) {
      g.panel = "住所";
      return true;
    }
    if (key === "e" && g.room?.kind === "倉庫") {
      if (this.ready(g)) g.panel = "發射機";
      else g.say(this.goal(g));
      return true;
    }
    return false;
  }
}
