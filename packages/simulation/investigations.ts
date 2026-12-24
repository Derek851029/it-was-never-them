import {
  collars,
  parcels,
  messages,
  dossiers,
} from "../content/investigations";
import { clamp, shuffle, random } from "../shared";
import { remember } from "../ai";
import type { Game } from "./index";

// All diagrams are reconstructed from a private seed stream. Opening a
// notebook or asking for a hint can never consume simulation randomness.
export const turn = (p: number) => ((p << 1) & 15) | (p >> 3);
export const lines = " ╵╶└╷│┌├╴┘─┴┐┤┬┼";
export const runs = (row: number[]) =>
  (
    row
      .map((v) => (v === 1 ? "1" : "0"))
      .join("")
      .match(/1+/g) ?? []
  )
    .map((s) => s.length)
    .join(" ") || "0";
const trail = [
  0, 1, 7, 6, 12, 18, 19, 20, 26, 25, 24, 30, 31, 32, 33, 27, 21, 15, 14, 8, 2,
  3, 4, 10, 16, 17, 23, 22, 28, 34, 35, 29,
];
const directions = [-6, 1, 6, -1];
function beside(i: number, j: number) {
  return (
    j >= 0 &&
    j < 36 &&
    Math.abs((i % 6) - (j % 6)) +
      Math.abs(Math.floor(i / 6) - Math.floor(j / 6)) ===
      1
  );
}
const patterns = [
  [
    "00010000",
    "00111000",
    "01000110",
    "10111001",
    "00111000",
    "00010000",
    "00111000",
    "11111111",
  ],
  [
    "01000010",
    "11100111",
    "11111111",
    "10111101",
    "01111110",
    "01100110",
    "00111100",
    "00011000",
  ],
];
export function routeMark(path: number[], i: number) {
  if (!path.includes(i)) return "×";
  return (
    ["車", "一", "二", "三", "四", "營"][
      [0, 5, 11, 17, 26, 31].indexOf(path.indexOf(i))
    ] ?? ""
  );
}
function validTrail(path: number[], cells: number[]) {
  const stops = cells.map((i) => routeMark(path, i)).join("");
  return (
    new Set(cells).size === cells.length &&
    cells.every((p, i) =>
      i === 0 ? p === path[0] : beside(cells[i - 1], p),
    ) &&
    "車一二三四營".startsWith(stops) &&
    (!stops.endsWith("營") || cells.length === path.length)
  );
}
export function water(cells: number[]) {
  const wet = new Set([14]);
  let leaks = 0;
  cells.forEach((p, i) =>
    directions.forEach((offset, d) => {
      if (p & (1 << d)) {
        const j = i + offset;
        if (!beside(i, j) || !(cells[j] & (1 << ((d + 2) % 4)))) leaks++;
      }
    }),
  );
  for (const i of wet) {
    directions.forEach((offset, d) => {
      const j = i + offset;
      if (
        cells[i] & (1 << d) &&
        beside(i, j) &&
        cells[j] & (1 << ((d + 2) % 4))
      )
        wet.add(j);
    });
  }
  return { wet, leaks };
}
export function diagram(seed: number, chapter: number) {
  const roll = random(seed ^ Math.imul(chapter, 0x5abc73d));
  const order = (n: number) =>
    shuffle(
      Array.from({ length: n }, (_, i) => i),
      roll,
    );
  let initial: number[] = [],
    solution: number[] = [],
    clues: string[] = [],
    cards: number[] = [];
  if (chapter === 1) {
    const a = order(6),
      b = order(6),
      [u, v, w, x, y, z] = a.map((i) => collars[i]),
      [k, l, m, n, o, p] = b.map((i) => parcels[i]);
    solution = [...a, ...b];
    initial = solution.map(() => -1);
    clues = [
      "超市存根　清晨領走的是" + k + "。" + n + "比" + l + "晚兩班。",
      "長椅背面　" + w + "比" + u + "晚，" + y + "又比" + w + "晚兩班。",
      "項圈內側　戴" +
        v +
        "的孩子比" +
        w +
        "早。牠和帶" +
        m +
        "的孩子隔鄰班，先後不詳。",
      "寄養錄影　" + u + "送達後，剛好隔三個班次才送來" + n + "。",
      "志工簽名　" + z + "帶著" + p + "，抵達時間在" + v + "和" + y + "之後。",
      "阿禾留言　" + y + "的那一籠還塞著" + o + "。帶" + m + "的孩子在牠之前。",
      "領養簿　只有" + x + "的資料全被擦掉。沒人願意說是誰接走牠。",
    ];
  } else if (chapter === 2) {
    cards = order(messages.length);
    solution = Array.from({ length: 8 }, (_, i) => i);
  } else if (chapter === 3) {
    const flip = Math.floor(roll() * 8);
    solution = trail.map((i) => {
      let x = i % 6,
        y = Math.floor(i / 6);
      if (flip & 1) x = 5 - x;
      if (flip & 2) y = 5 - y;
      return flip & 4 ? y + 6 * x : x + 6 * y;
    });
    initial = [solution[0]];
  } else if (chapter === 4) {
    // Grow a spanning tree from the pump. Rotation can always be undone.
    solution = Array(36).fill(0);
    const reached = [14];
    while (reached.length < 36) {
      const edges = reached.flatMap((i) =>
        directions
          .map((offset, d) => ({ i, j: i + offset, d }))
          .filter((e) => beside(i, e.j) && !reached.includes(e.j)),
      );
      const { i, j, d } = edges[Math.floor(roll() * edges.length)];
      solution[i] |= 1 << d;
      solution[j] |= 1 << ((d + 2) % 4);
      reached.push(j);
    }
    initial = solution.map((p) => {
      for (let n = Math.floor(roll() * 4); n > 0; n--) p = turn(p);
      return p;
    });
  } else if (chapter === 5) {
    solution = patterns[seed % 2].join("").split("").map(Number);
    initial = solution.map(() => 0);
  }
  return { chapter, initial, solution, clues, cards };
}
type Diagram = ReturnType<typeof diagram>;
export function validDraft(d: Diagram, cells: number[]) {
  if (!cells.length) return true;
  if (d.chapter === 2)
    return (
      cells.length <= 8 &&
      new Set(cells).size === cells.length &&
      cells.every((i) => i >= 0 && i < messages.length)
    );
  if (d.chapter === 3) return validTrail(d.solution, cells);
  if (cells.length !== d.initial.length) return false;
  if (d.chapter === 1)
    return [cells.slice(0, 6), cells.slice(6)].every((row) =>
      row.every(
        (v, i) => v === -1 || (v >= 0 && v < 6 && row.indexOf(v) === i),
      ),
    );
  if (d.chapter === 4)
    return cells.every((v, i) => {
      const a = d.initial[i],
        b = turn(a),
        c = turn(b);
      return v === a || v === b || v === c || v === turn(c);
    });
  return d.chapter === 5 && cells.every((v) => v >= 0 && v <= 2);
}
export function matches(d: Diagram, cells: number[]) {
  if (d.chapter === 3)
    return cells.length === d.solution.length && validTrail(d.solution, cells);
  if (d.chapter === 4) {
    const { wet, leaks } = water(cells);
    return !leaks && wet.size === 36;
  }
  return (
    cells.length === d.solution.length &&
    cells.every(
      (v, i) => d.solution[i] === (d.chapter === 5 && v === 2 ? 0 : v),
    )
  );
}
export class Investigation {
  private plan?: Diagram;
  feedback = "";
  sheet(g: Game) {
    const ch = g.trip.chapter;
    if (this.plan?.chapter !== ch) this.plan = diagram(g.seed, ch);
    return this.plan;
  }
  active(g: Game) {
    const t = g.trip;
    if (!t.chapter || this.done(g) || g.end) return false;
    switch (t.chapter) {
      case 1:
        return (
          t.has("list") &&
          t.has("tag") &&
          t.has("bell") &&
          g.story.getAllies(g).length > 0
        );
      case 2:
        return ["tape", "log", "radio"].every((k) => t.has(k));
      case 3:
        return t.has("camp");
      case 4:
        return t.book.receiver === 2;
      case 5:
        return true;
    }
    return false;
  }
  done(g: Game) {
    const t = g.trip;
    // Saved journeys past a one-time choice keep their original outcome.
    if (
      (t.chapter === 2 && t.book.decision) ||
      (t.chapter === 4 &&
        (t.has("stairs") || t.has("origin") || t.book.below)) ||
      (t.chapter === 5 && t.endings.length)
    )
      return true;
    return (
      t.has("plan-" + t.chapter + "-0") || t.has("plan-" + t.chapter + "-1")
    );
  }
  solved(g: Game) {
    return g.trip.has("proof-" + g.trip.chapter);
  }
  cells(g: Game) {
    const a = g.trip.book.draft;
    return a.length ? a : this.sheet(g).initial;
  }
  private writable(g: Game) {
    return g.panel === "旅程" && this.active(g) && !this.solved(g);
  }
  change(g: Game, index: number, value = -1) {
    if (
      !this.writable(g) ||
      !Number.isInteger(index) ||
      !Number.isInteger(value)
    )
      return;
    const d = this.sheet(g),
      a = this.cells(g).slice();
    this.feedback = "";
    if (d.chapter === 1 && index >= 0 && index < 12) {
      const other = a.indexOf(value, index < 6 ? 0 : 6);
      if (
        value !== -1 &&
        other >= 0 &&
        Math.floor(other / 6) === Math.floor(index / 6)
      )
        a[other] = a[index];
      a[index] = value;
    } else if (d.chapter === 2 && d.cards.includes(index)) {
      const pos = a.indexOf(index);
      if (pos >= 0) a.splice(pos, 1);
      else if (a.length < 8) a.push(index);
      else {
        this.feedback = "原帶只有八段，先取下一段。";
        return;
      }
    } else if (d.chapter === 3 && index >= 0 && index < 36) {
      if (a.includes(index)) a.splice(a.indexOf(index) + 1);
      else a.push(index);
    } else if (
      index >= 0 &&
      index < a.length &&
      (d.chapter === 4 || d.chapter === 5)
    ) {
      a[index] = d.chapter === 4 ? turn(a[index]) : (a[index] + 1) % 3;
    } else return;
    if (!validDraft(d, a)) {
      this.feedback = "確認相鄰的巷道、站序和剩餘的巡巷格數。";
      return;
    }
    g.trip.book.draft = a;
  }
  clear(g: Game) {
    if (!this.writable(g)) return;
    this.feedback = "";
    g.trip.book.draft = [];
  }
  help(g: Game) {
    if (!this.writable(g)) return;
    const d = this.sheet(g),
      a = this.cells(g);
    if (matches(d, a)) {
      this.feedback = "線索都對上了，請核對紀錄。";
      return;
    }
    const i = d.solution.findIndex(
        (v, i) => v !== a[i] && !(d.chapter === 5 && v === 0 && a[i] === 2),
      ),
      v = d.solution[i];
    const point = (pos: number, size: number) =>
      Math.floor(pos / size) + 1 + " 行 " + ((pos % size) + 1) + " 列";
    this.feedback =
      "鉛筆痕　" +
      [
        "",
        "第 " + ((i % 6) + 1) + " 班有" + (i < 6 ? collars : parcels)[v],
        "第 " + (i + 1) + " 段開頭是" + messages[v]?.slice(0, 10),
        "第 " + (i + 1) + " 步在 " + point(v, 6),
        point(i, 6) + " 的管件應該是 " + lines[v],
        point(i, 8) + (v ? " 點亮" : " 保持暗格"),
      ][d.chapter];
  }
  check(g: Game) {
    if (!this.writable(g)) return;
    const d = this.sheet(g);
    if (!matches(d, this.cells(g))) {
      this.feedback = [
        "",
        "有一班的失物或項圈對不上。",
        "剪接處還有雜音，雨只下過一次，聽聽背景的門鈴。",
        "還有巷道沒有巡過。",
        "管線還有缺口，檢查牆邊。",
        "海上的燈沒有回應，再數一遍亮格。",
      ][d.chapter];
      return;
    }
    this.feedback = "";
    g.trip.book.draft = [];
    g.trip.record(g, "proof-" + d.chapter, dossiers[d.chapter - 1].result);
  }
  choose(g: Game, option: number) {
    if (
      !this.active(g) ||
      g.panel !== "旅程" ||
      !this.solved(g) ||
      ![0, 1].includes(option)
    )
      return;
    const ch = g.trip.chapter;
    if (ch === 2) return;
    const page = dossiers[ch - 1];
    if (!("choices" in page)) return;
    const [label, story] = page.choices[option];
    if (!g.trip.record(g, "plan-" + ch + "-" + option, label + "　" + story))
      return;
    if (ch === 1) {
      if (!option)
        for (const a of g.story.getAllies(g)) {
          a.attachment = clamp(a.attachment + 18);
          remember(a, "舊手套");
        }
      else {
        g.people[0].relation += 2;
        g.people[0].alert = 0;
      }
    }
    if (ch === 3)
      for (const i of option ? [0, 3, 5] : [8]) g.story.storage[i] += 2;
    if (ch === 4 && !option) for (const a of g.story.sheltered(g)) a.fear = 0;
    g.trip.update(g);
  }
}
