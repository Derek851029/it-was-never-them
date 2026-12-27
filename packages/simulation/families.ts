import { remember, type Animal } from "../ai";
import { calls, familyGifts } from "../content/families";
import { items } from "../content";
import { distance, clamp } from "../shared";
import type { Game } from "./index";

export function onAir(g: Game) {
  return g.trip.chapter >= 3 && g.trip.has("camp") && g.refuge.has("radio");
}
export function callFor(g: Game, a: Animal) {
  return calls[(g.seed + a.id * 5 + a.age) % calls.length];
}
export function familyStatus(g: Game, a: Animal) {
  return g.trip.has("family-" + a.id)
    ? "重逢"
    : g.trip.has("farewell-" + a.id)
      ? "已示警"
      : g.trip.has("voice-" + a.id)
        ? "已聯絡"
        : "尋找中";
}
export function familyCount(g: Game) {
  let reunited = 0,
    warned = 0,
    total = 0;
  for (const a of g.pets) if (a.home >= 0) total++;
  const reached = new Set<string>();
  for (const { id } of g.trip.book.log) {
    if (id.startsWith("voice-")) reached.add(id.slice(6));
    if (id.startsWith("family-")) {
      reunited++;
      reached.delete(id.slice(7));
    }
    if (id.startsWith("farewell-")) {
      warned++;
      reached.delete(id.slice(9));
    }
  }
  const heard = reached.size;
  return { reunited, warned, heard, total };
}
export const inTent = (g: Game, a: Animal) =>
  g.blocks[a.room]?.kind === "停車場";

// A case is never resolved from the book alone. A changed pet may have
// left for the street. Its original household can still identify the tag.
export function contact(g: Game, a: Animal) {
  if (
    g.end ||
    !onAir(g) ||
    g.trip.book.below ||
    a.home < 0 ||
    g.panel !== "旅程" ||
    g.pets[a.id] !== a
  )
    return;
  const state = familyStatus(g, a);
  if (state === "重逢" || state === "已示警") return;
  const near = g.choices.includes(a);
  const gone = a.hp <= 0 || a.stage === "Changing" || a.stage === "Transformed";
  if (
    gone &&
    (near ||
      g.local === a.home ||
      (!g.room &&
        g.door?.id === a.home &&
        g.blocks[a.home].visited &&
        g.notes["B" + a.home] &&
        g.trip.book.receiver === 2))
  )
    return "回報名牌";
  if (!near || gone) return;
  if (a.oddSeen || (a.stage === "Symptomatic" && a.visits)) return "通報異常";
  if (state === "尋找中") {
    if (a.responses && a.senses.includes(callFor(g, a)[0]))
      return "接通家人的聲音";
    return;
  }
  const camp = g.trip.address(g, "停車場");
  if (
    a.command &&
    a.room === -1 &&
    (g.door === camp || distance(g.p, camp) < 6) &&
    distance(a, camp) < 11 &&
    !["returning", "home"].includes(a.command)
  )
    return "交給家人";
}
export function canEnterTent(a: Animal) {
  return (
    a.hp > 0 &&
    !a.level &&
    !a.exposure &&
    (a.stage === "Healthy" || a.stage === "Immune" || a.stage === "Exposed")
  );
}
export function answer(
  g: Game,
  a: Animal,
  action: NonNullable<ReturnType<typeof contact>>,
) {
  if (!action || contact(g, a) !== action) return;
  const n = g.people.find((p) => p.id === a.home);
  if (!n) return;
  const b = g.blocks[a.home];
  const name = b.name + " · " + a.name;
  const [, , ending] = callFor(g, a);
  if (action === "交給家人") {
    if (!canEnterTent(a)) {
      g.say("志工攔下了牠。先遠離異變者，在外面觀察牠的反應。");
      return;
    }
    const gift = familyGifts[b.q];
    if (
      !g.trip.record(
        g,
        "family-" + a.id,
        name +
          "　" +
          ending +
          "　家人送到物資櫃的謝禮是" +
          items[gift][0] +
          "。",
        g.trip.address(g, "停車場").name + " 營地",
      )
    )
      return;
    // The tent is the camp's separate interior. Keep the same animal and
    // owner ids, release the outdoor slot and remove it from street contact.
    const camp = g.trip.address(g, "停車場");
    const spot = { x: (a.id % 9) - 4, z: Math.floor(a.id / 9) - 3 };
    Object.assign(a, spot, {
      room: camp.id,
      anchor: { ...spot },
      destination: { ...spot },
      command: "",
      scout: -1,
      berth: undefined,
      goal: "Sleep",
      speed: 0,
      fear: 0,
      ownerBond: 100,
      until: g.time,
    });
    if (g.focus === a.id) g.focus = -1;
    remember(a, "和家人重逢");
    g.story.storage[gift]++;
    n.relation += 2;
    return;
  }
  if (action === "接通家人的聲音") {
    if (
      !g.trip.record(
        g,
        "voice-" + a.id,
        name +
          "　" +
          n.title +
          "喊了牠的小名。「牠最愛吃" +
          items[a.prefer][0] +
          "。如果牠願意，能陪牠走到停車場嗎？」",
      )
    )
      return;
    a.attachment = clamp(a.attachment + 12);
    a.fear = clamp(a.fear - 28);
    a.trust = clamp(a.trust + 22);
    remember(a, "認出電話裡的聲音");
  } else {
    if (
      !g.trip.record(
        g,
        "farewell-" + a.id,
        name +
          "　我讓" +
          n.title +
          "留在帳篷裡，不要循著叫聲出門。電話那頭傳來收起牽繩的聲音。",
      )
    )
      return;
  }
  n.relation++;
}
