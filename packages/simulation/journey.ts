import { cases, departures } from "../content/campaign";
import { dossiers } from "../content/investigations";
import { errands } from "../content/streets";
import { district, zones } from "../world";
import type { Game } from "./index";
import { leadFor, leads } from "./relay";

// These objectives also exist in the short story. A returning companion,
// a second meal or the other source of a frequency is not another task.
export const milestones = {
  feed: "第一次餵食",
  recruit: "邀請夥伴同行",
  breach: "揭開偽裝",
  base: "建立安全據點",
  shelter: "安置夥伴",
  upgrade: "升級接收器",
  evidence: "錄下異音或擊退異變者",
  transmit: "切斷訊號",
};
export type Milestone = keyof typeof milestones;

const ordinary = new Set<string>([
  ...Object.keys(milestones),
  ...cases.map((c) => c.id),
  ...leads.map((_, i) => "sample-" + i),
  "sensor",
  "calibrate",
  "stairs",
  "origin",
  "choice",
  "radio-rescue",
]);
const major = new Set<string>([
  ...dossiers.map((_, i) => "proof-" + (i + 1)),
  ...errands.map((q) => "side-" + q.id),
  ...departures.map((d) => "ending-" + d.id),
  "transmit",
]);

export function rewardFor(id: string) {
  if (major.has(id) || /^(family|farewell)-\d+$/.test(id)) return 40;
  return ordinary.has(id) ? 20 : 0;
}

export function locationOf(g: Game) {
  if (g.trip.book.below) return g.room!.name + " · 地下泵房";
  if (g.room) return g.room.name;
  const door = g.door;
  if (door) return door.name + (door.out ? "" : " 門外");
  return zones[district(g.p)] + "街道";
}

function errand(id: string) {
  const match = /^side-([a-z]+)(?:-(\d+))?$/.exec(id);
  if (!match) return;
  const q = errands.find((q) => q.id === match[1]);
  if (!q) return;
  const index = match[2] === undefined ? q.steps.length - 1 : Number(match[2]);
  const step = q.steps[index];
  if (step) return { q, step };
}

// Old entries have elapsed time but no coordinates. Resolve fixed sites from
// the original world, never from the player's position at load time.
export function historicPlace(g: Game, id: string) {
  const c = cases.find((c) => c.id === id);
  if (c) return g.trip.address(g, c.place).name;
  const task = errand(id);
  if (task) return g.streets.location(g, task.step[0]).name;
  if (id === "stairs" || id === "origin")
    return g.trip.address(g, "廢屋").name + " · 地下泵房";
  if (/^(family-|talk-camp-)/.test(id))
    return g.trip.address(g, "停車場").name + " 營地";
  if (id.startsWith("ending-")) return g.trip.address(g, "倉庫").name;
  if (
    /^(build-|alarm-|fix-|radio-rescue$|base$|shelter$|upgrade$|sensor$|calibrate$)/.test(
      id,
    )
  )
    return g.blocks[0].name;
  if (id.startsWith("cache-")) return g.blocks[Number(id.slice(6))]?.name;
}

export function entryLabel(id: string) {
  const c = cases.find((c) => c.id === id);
  if (c) return c.label;
  const task = errand(id);
  if (task) return id === "side-" + task.q.id ? "委託結案" : task.step[1];
  if (id.startsWith("proof-")) return dossiers[Number(id.slice(6)) - 1]?.title;
  if (id.startsWith("plan-") || id === "choice") return "調查決策";
  if (id.startsWith("cache-")) return "住宅搜集";
  if (/^(family|farewell|voice)-/.test(id)) return "營地尋親";
  if (id.startsWith("omen-")) return "街區異聞";
  if (id.startsWith("talk-camp-")) return "營地交談";
  if (id.startsWith("build-")) return "據點設施";
  if (id.startsWith("chapter")) return "章節開始";
  if (id.startsWith("ending-")) return "旅程結局";
  if (id === "alarm-拍門") return "門外的暗號";
  if (id.startsWith("door-reply-")) return "第四下";
  if (id === "origin") return "讀取黑盒";
  if (id === "stairs") return "開啟磁鎖";
  if (id === "sensor") return "製作偵測器";
  if (id === "calibrate") return "校準偵測器";
  if (id === "breach") return "揭開偽裝";
  return rewardFor(id) ? "任務完成" : "旅程手記";
}

// Only durable evidence can recover objectives that predate the journal.
export function previousObjectives(g: Game) {
  const done: Milestone[] = [];
  const s = g.story;
  if (g.fed.size) done.push("feed");
  if (
    s.level ||
    g.trip.chapter >= 2 ||
    g.pets.some((a) => a.command || a.memory.includes("加入"))
  )
    done.push("recruit");
  if (g.discovered.size) done.push("breach");
  if (s.level) done.push("base");
  if (
    s.sheltered(g).length ||
    g.trip.chapter >= 4 ||
    g.pets.some((a) => a.memory.includes("平安到家"))
  )
    done.push("shelter");
  if (s.level >= 2) done.push("upgrade");
  const entries: { id: string; text: string; place?: string }[] = done.map(
    (id) => ({
      id,
      text: milestones[id],
      place: historicPlace(g, id),
    }),
  );
  for (const kind of s.records) {
    const i = leadFor(kind);
    entries.push({
      id: "sample-" + i,
      text: "採樣 · " + leads[i].label,
      place: g.trip.address(g, kind).name,
    });
  }
  if (s.kills || s.relay.traced)
    entries.push({
      id: "evidence",
      text: milestones.evidence,
    });
  return entries;
}
