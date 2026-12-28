import {
  historicPlace,
  locationOf,
  milestones,
  previousObjectives,
  rewardFor,
  type Milestone,
} from "./journey";
import { Investigation } from "./investigations";
import { dossiers } from "../content/investigations";
import { breeds } from "../content";
import { z } from "zod";
import type { Game } from "./index";
import {
  cases,
  chapters,
  departures,
  transmissions,
} from "../content/campaign";
import { distance, clamp } from "../shared";
export const bookSchema = z
  .object({
    backPay: z.int().nonnegative().optional(),
    reading: z
      .array(z.number().min(0).max(1e10))
      .length(6)
      .default(() => [0, 0, 0, 0, 0, 0]),
    draft: z.array(z.int().min(-1).max(35)).max(64).default([]),
    chapter: z.int().min(0).max(5).default(0),
    log: z
      .array(
        z.object({
          id: z.string().max(52),
          text: z.string().max(400),
          at: z.number().nonnegative(),
          chapter: z.int().min(0).max(5),
          place: z.string().max(100).optional(),
          reward: z.int().min(0).max(1000).default(0),
          recovered: z.literal(true).optional(),
        }),
      )
      .max(512)
      .default([]),
    decision: z.enum(["", "warn", "silent"]).default(""),
    receiver: z.int().min(0).max(2).default(0),
    below: z.boolean().default(false),
  })
  .refine(
    (b) =>
      new Set(b.log.map((e) => e.id)).size === b.log.length &&
      b.log.every((e) => e.chapter <= b.chapter) &&
      (!b.below || b.receiver === 2),
    "旅程紀錄不一致",
  );
export class Campaign {
  book = bookSchema.parse({ backPay: 0 });
  payout = { amount: 0, until: 0 };
  investigation = new Investigation();
  // Simulation pauses for field notes. Count only visible, focused frames
  // spent investigating, never the delay between a save and a later load.
  read(g: Game, seconds: number) {
    if (
      !g.end &&
      Number.isFinite(seconds) &&
      seconds > 0 &&
      seconds <= 1 &&
      [
        "旅程",
        "地圖",
        "夥伴",
        "住所",
        "商店",
        "背包",
        "觀察筆記",
        "發射機",
        "最後的選擇",
      ].includes(g.panel)
    )
      this.book.reading[this.chapter] += seconds;
  }
  duration(g: Game) {
    return g.time + this.book.reading.reduce((n, v) => n + v, 0);
  }
  splits(g: Game) {
    const history = this.book.log.filter((e) => e.id === "chapter" + e.chapter);
    return history.map((e, i) => ({
      title: chapters[e.chapter],
      field: (history[i + 1]?.at ?? g.time) - e.at,
      notes: this.book.reading[e.chapter],
    }));
  }
  get chapter() {
    return this.book.chapter;
  }
  get endings() {
    return departures.filter((d) => this.has("ending-" + d.id));
  }
  get title() {
    return chapters[this.chapter];
  }
  has(id: string) {
    return this.book.log.some((e) => e.id === id);
  }
  begin(g: Game) {
    if (!this.chapter) {
      this.advance(g);
      g.notice = 0;
    }
  }
  chapterNote(g: Game) {
    const name = g.pets[1].name;
    switch (this.chapter) {
      case 1:
        return (
          "阿禾的留言　「今晚能替我餵一次嗎？" +
          name +
          "還在寄養戶那裡。下了夜班我就去接牠。」這是她三天前留的。"
        );
      case 2:
        return "小時候阿禾總把鑰匙忘在屋裡。兩下快，一下慢。就算從睡夢中驚醒，我也認得她的敲門聲。";
      case 3:
        return this.book.decision === "warn"
          ? "我警告阿禾別回去。十分鐘後，外線又響了。同一個聲音問我，為什麼還不來開門。"
          : "我拔了外線，把插頭放在桌上。聽筒裡有人輕輕說了聲謝謝。";
      case 4:
        return this.has("door-reply-tap")
          ? "我在門上多敲的那一下，也出現在泵房的波形裡。錄音日期是昨天。"
          : "泵房鑰匙的齒縫裡卡著幾根毛。摸到牠們時，我想起 " +
              name +
              " 第一次躲進我雨衣裡的樣子。";
      case 5:
        return "按下發話鍵前，我把名冊翻到最後。阿禾替每個人留了一格，讓回來的人自己簽名。";
      default:
        return "";
    }
  }
  private advance(g: Game) {
    this.book.draft = [];
    this.book.chapter++;
    this.record(
      g,
      "chapter" + this.chapter,
      "第 " + this.chapter + " 章　" + this.title + "　" + this.chapterNote(g),
    );
  }
  private append(g: Game, id: string, text: string, place?: string) {
    if (this.has(id) || g.end) return false;
    const reward = rewardFor(id);
    this.book.log.push({
      id,
      text,
      at: g.time,
      chapter: this.chapter,
      place: place ?? locationOf(g),
      reward,
    });
    if (reward) {
      g.pack.cash += reward;
      this.payout = {
        amount: reward + (this.payout.until > g.time ? this.payout.amount : 0),
        until: g.time + 3,
      };
    }
    return true;
  }
  record(g: Game, id: string, text: string, place?: string) {
    if (!this.chapter && !id.startsWith("cache-")) return false;
    if (!this.append(g, id, text, place)) return false;
    g.say(text);
    return true;
  }
  // Preserve the action's own feedback (e.g. the escape warning).
  complete(g: Game, id: Milestone, place?: string) {
    this.append(g, id, milestones[id], place);
  }
  sample(g: Game, index: number, label: string) {
    this.append(g, "sample-" + index, "採樣 · " + label);
  }
  migrate(g: Game) {
    if (this.book.backPay !== undefined) return;
    const recovered = previousObjectives(g).filter((e) => !this.has(e.id));
    this.book.log.unshift(
      ...recovered.map((e) => ({
        ...e,
        at: 0,
        chapter: this.chapter,
        recovered: true as const,
        reward: 0,
      })),
    );
    let total = 0;
    for (const e of this.book.log) {
      e.place ??= historicPlace(g, e.id);
      if (!e.reward) {
        e.reward = rewardFor(e.id);
        total += e.reward;
      }
    }
    this.book.backPay = total;
    g.pack.cash += total;
  }
  address(g: Game, place: string) {
    if (place === "寄養戶") return g.blocks[g.pets[1].home];
    if (place === "避難戶") return g.blocks.find((b) => b.q === 3 && b.house)!;
    return g.blocks.find((b) => b.kind === place)!;
  }
  get unlocked() {
    return !this.chapter || !!this.book.decision;
  }
  channel(g: Game) {
    return (g.seed + g.pets[1].home) % 3;
  }
  text(g: Game, id: string) {
    const raw = cases.find((c) => c.id === id)!.text;
    switch (id) {
      case "tag":
        return raw + "　送回 " + this.address(g, "寄養戶").name;
      case "bell":
        return (
          g.people[0].title +
          "　" +
          raw +
          "　" +
          g.pets[1].name +
          " 伸出前爪，在門上照樣敲了三下。"
        );
      case "tape":
        return (
          raw +
          "　" +
          transmissions
            .map(
              (t, i) => t + (i === this.channel(g) ? "有喀噠聲" : "只有人聲"),
            )
            .join("，") +
          "。"
        );
      case "camp":
        return (
          raw +
          (this.book.decision === "warn"
            ? "阿禾聽見了警告，平安趕到。"
            : "沒人敢再開外線。阿禾仍然失聯。")
        );
      default:
        return raw;
    }
  }
  pending(g: Game) {
    return cases
      .filter(
        (c) =>
          c.chapter === this.chapter &&
          !this.has(c.id) &&
          (c.id !== "camp" || this.has("ferry")),
      )
      .map((c) => ({ ...c, building: this.address(g, c.place) }));
  }
  get solving() {
    return (
      this.chapter === 2 &&
      !this.book.decision &&
      this.has("proof-2") &&
      ["tape", "log", "radio"].every((k) => this.has(k))
    );
  }
  decide(g: Game, line: number, warn: boolean) {
    if (!this.solving || g.panel !== "旅程") return;
    if (line !== this.channel(g))
      return g.say("聽筒裡只有自己的聲音。核對錄音帶和行車紀錄器的按鍵聲。");
    this.book.decision = warn ? "warn" : "silent";
    if (warn) {
      g.people[0].relation++;
      g.people[0].alert = clamp(g.people[0].alert + 18);
    } else g.pack.charge = 100;
    this.record(
      g,
      "choice",
      warn
        ? "我警告阿禾別回去。「你還記得牠以前怎麼等門嗎？」她停了一會兒。「牠會等我敲完，才用鼻子推門。」"
        : "我鎖了外線，取下備用電源。聽筒裡的阿禾只來得及說「別敲第三下」。",
    );
  }
  update(g: Game) {
    if (!this.chapter || g.end) return;
    const s = g.story;
    if (
      this.chapter === 1 &&
      this.investigation.done(g) &&
      !this.pending(g).length &&
      s.getAllies(g).length
    ) {
      this.advance(g);
      g.people[0].state = "守在門邊";
      g.pets[1].fear = clamp(g.pets[1].fear + 20);
    }
    if (this.chapter === 2 && this.book.decision && g.discovered.size) {
      this.record(
        g,
        "breach",
        "寄養簿上記的那聲呼喚，竟從一張變了形的嘴裡傳出來。",
      );
      this.advance(g);
    }
    if (
      this.chapter === 3 &&
      this.has("camp") &&
      this.investigation.done(g) &&
      s.level >= 2 &&
      s.sheltered(g).length
    )
      this.advance(g);
    if (
      this.chapter === 4 &&
      this.has("origin") &&
      s.records.size === 3 &&
      (s.relay.traced || s.kills)
    )
      this.advance(g);
  }
  field(g: Game) {
    const b = g.room ?? g.door;
    if (!this.chapter || !b) return;
    if (this.book.below)
      return this.has("origin")
        ? "返回地面"
        : g.p.z < 2
          ? "靠近北牆主機"
          : "讀取黑盒";
    const task = this.pending(g).find(
      (t) => t.building === b && (b.out || g.room),
    );
    if (task) return task.label;
    if (g.room?.kind === "廢屋" && this.chapter >= 4)
      return this.book.receiver === 2 &&
        (this.chapter > 4 || this.investigation.done(g))
        ? "開啟地下泵房"
        : "檢查磁鎖";
  }
  inspect(g: Game) {
    const action = this.field(g);
    if (!action) return g.say("這裡沒有新發現。V 查看旅程");
    const task = this.pending(g).find((t) => t.label === action);
    if (task) {
      if (task.id === "bell") {
        const n = g.people[0];
        n.relation++;
        n.alert = 0;
        n.talkingUntil = g.time + 6;
        g.knock();
      }
      if (task.id === "ferry") {
        const n = g.people.find((n) => n.id === task.building.id)!;
        n.relation += 2;
        n.away = true;
        n.evacuatedAt = g.time;
      }
      task.building.visited = true;
      this.record(g, task.id, this.text(g, task.id));
      this.update(g);
      return;
    }
    if (this.book.receiver < 2)
      return g.say("磁鎖上有一道結晶。回住所校準偵測器。");
    if (this.chapter === 4 && !this.investigation.done(g))
      return g.say("V 旅程，依管線圖排掉積水。");
    if (!this.book.below) {
      g.travel(g.room);
      this.book.below = true;
      this.record(
        g,
        "stairs",
        "泵房入口的水退了。我往下走，鞋底黏滿一團團白色的毛。",
      );
      return;
    }
    if (this.has("origin")) return g.travel();
    if (g.p.z < 2) return g.say("沿黃色引導線走到盡頭，靠近主機再讀取。");
    this.record(
      g,
      "origin",
      "港區潮汐試驗，第零號。海底電纜把遇難者的求救聲帶回泵房。培養槽先學會了聲音，再學會了肉身。牠們只會複誦，從沒有人真的在求救。",
    );
    this.update(g);
  }
  research(g: Game) {
    if (g.local !== 0 || this.chapter !== 4 || g.panel !== "住所") return;
    if (!this.book.receiver) {
      if (!this.has("foil") || !this.has("lens"))
        return g.say("需要工廠屏蔽網與寵物店換能器");
      this.book.receiver = 1;
      this.record(g, "sensor", "寬頻偵測器接上了。門外也能判讀室內訊號。");
    } else if (this.book.receiver === 1) {
      if (!this.has("salt")) return g.say("需要廢屋井沿的鹽晶");
      this.book.receiver = 2;
      this.record(
        g,
        "calibrate",
        "晶體校準完成。能偵測門外威脅。先接通管線，再打開廢屋裡的磁鎖。",
      );
    }
  }
  reading(g: Game) {
    const b = g.room ?? g.door;
    if (!this.book.receiver || !b) return "";
    let n = 0,
      outside = 0;
    for (const a of g.pets) {
      if (a.hp <= 0) continue;
      if (
        a.room === b.id &&
        (a.level || (a.stage !== "Healthy" && a.stage !== "Immune"))
      )
        n++;
      if (
        this.book.receiver === 2 &&
        g.room &&
        !this.book.below &&
        a.room === -1 &&
        (a.stage === "Changing" || a.stage === "Transformed") &&
        distance(a, b.door) < 8 &&
        g.clear(a, b.door, -1)
      )
        outside++;
    }
    if (outside)
      return (n ? "室內 " + n + "／" : "") + "門外 " + outside + " 道異波";
    return (
      "偵測　" +
      (!n ? "平穩" : this.book.receiver === 1 ? "有干擾" : n + " 道異波")
    );
  }
  objective(g: Game) {
    if (!this.chapter) return;
    const s = g.story;
    if (this.chapter === 1 && !g.fed.size) return;
    if (!g.discovered.size && !g.pack.bag[0] && g.pack.cash < 12)
      return { title: "緊急補給", detail: "到公園按 L 取飼料，背包滿時先整理" };
    if (!s.getAllies(g).length)
      return {
        title: "邀請夥伴",
        detail: "餵食與撫摸街狗至信任 55，按 T 邀請",
      };
    if (this.chapter === 3 && !s.level)
      return { title: "建立據點", detail: "到海棠里住所按 E 建立據點" };
    if (
      this.chapter >= 3 &&
      !s.sheltered(g).length &&
      !s.getAllies(g).some((a) => a.command === "returning")
    )
      return { title: "安置夥伴", detail: "K 夥伴 → 返回據點，安置至少一隻" };
    if (this.book.below)
      return {
        title: "地下泵房",
        detail: this.has("origin") ? "Q 回到地面" : "走到北牆主機按 B 讀取黑盒",
      };
    const next = this.pending(g)[0];
    if (next)
      return {
        title: "現場調查",
        detail: next.building.name + "　B " + next.label,
      };
    if (this.investigation.active(g) && !this.solving)
      return {
        title: "互助會調查",
        detail:
          "V 旅程，" +
          (this.investigation.solved(g) ? "決定下一步 · " : "調查 · ") +
          dossiers[this.chapter - 1].title,
      };
    if (this.solving)
      return {
        title: "聯絡阿禾",
        detail: "V 旅程，核對錄音並決定是否警告阿禾",
      };
    if (this.chapter === 2)
      return {
        title: "重訪寄養戶",
        detail:
          this.address(g, "寄養戶").name +
          " 的 " +
          breeds[g.pets[1].breed] +
          g.pets[1].name +
          "，R 觀察 → F 開燈 → R 比對 → G 餵食",
      };
    if (this.chapter === 3 && s.level >= 2)
      return { title: "確認安置", detail: "確認夥伴安抵住所，K 查看返家進度" };
    if (this.chapter === 4) {
      if (this.book.receiver < 2)
        return { title: "校準偵測器", detail: "回住所按 E 製作並校準偵測器" };
      if (!this.has("origin"))
        return {
          title: "進入地下泵房",
          detail: "進入松川里廢屋，按 B 打開磁鎖",
        };
      if (!s.kills && !s.relay.traced) {
        const threat = g.near.find((a) => a.stage === "Transformed");
        if (threat) {
          const d = distance(g.p, threat);
          return {
            title: "取得異變證據",
            detail:
              d.toFixed(1) +
              " 公尺　" +
              (d >= 5.6
                ? "靠近到 5.6 公尺內錄音"
                : !g.clear(g.p, threat)
                  ? "繞開遮蔽物"
                  : "面向異變者按 R 錄音或用 X 反擊"),
          };
        }
        const source = g.pets.find((a) => g.discovered.has(a.id) && a.hp);
        if (s.records.size === 3 && source)
          return {
            title: "取得異變證據",
            detail:
              "回到 " +
              (g.blocks[source.room]?.name ?? "街上") +
              "，面向異變者按 R 錄音或用 X 反擊",
          };
      }
    }
  }
  lastMessage(g: Game, choice: string) {
    const name = g.story.sheltered(g)[0]?.name ?? "夥伴";
    const heard = this.has("alarm-拍門");
    const answered = this.has("door-reply-tap");
    const waited = this.has("door-reply-wait");
    if (choice === "leave")
      return answered
        ? "我多敲的第四下，從船艙下面傳了上來。" + name + "死死咬住我的袖口。"
        : "我摸了摸口袋裡的項圈。" +
            name +
            "把鼻尖塞進我的掌心。船笛響起時，我終於鬆開了手。";
    if (choice === "reply")
      return (
        (answered
          ? "電纜送回了我敲的第四下。阿禾聽完，握住了我的手。"
          : "阿禾在我身邊敲了兩下桌面。這回她沒敲第三下。") +
        name +
        "等了一會兒，自己把頭擱到她膝上。"
      );
    if (answered)
      return "我數到三，手已經搭上門閂。第四下響了。那是我在住所教給牠的。";
    return (
      (waited
        ? "我和上次一樣，靜靜等著。"
        : heard
          ? "我隔著門等了很久。"
          : "") +
      "門底下塞進一張輪值表。明天那一格空著。我拿起筆，這次親手簽了名。"
    );
  }
  final(g: Game, choice: string) {
    const route = departures.find((d) => d.id === choice);
    if (
      this.chapter !== 5 ||
      !route ||
      g.panel !== "最後的選擇" ||
      !g.story.ready(g) ||
      g.room?.kind !== "倉庫" ||
      g.end
    )
      return;
    if (choice === "reply" && !this.resonance(g))
      return g.say("需要阿禾的原聲和未中斷的錄音");
    this.record(
      g,
      "ending-" + route.id,
      "結局 · " +
        route.name +
        "　" +
        route.text +
        this.lastMessage(g, route.id),
    );
    // Keep a living, playable point at the transmitter. This hook never runs on death.
    g.onCheckpoint?.();
    g.panel = "";
    g.end = route.name;
  }
  resonance(g: Game) {
    return (
      this.book.decision === "warn" && g.story.relay.traced && !g.story.kills
    );
  }
}
