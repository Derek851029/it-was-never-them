import { useState } from "react";
import type { Animal } from "../ai";
import { breeds, items } from "../content";
import { zones } from "../world";
import type { Game } from "../simulation";
import {
  onAir,
  answer,
  familyStatus,
  familyCount,
  contact,
  callFor,
} from "../simulation/families";
import { touch } from "./touch";

function Dispatch({ g, a, paint }: { g: Game; a: Animal; paint: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [response, setResponse] = useState("");
  const [blocked, setBlocked] = useState(false);
  const send = () => {
    if (!action) return;
    answer(g, a, action);
    setResponse(g.message);
    setBlocked(action === "交給家人" && familyStatus(g, a) !== "重逢");
    setConfirm(false);
    paint();
  };
  const b = g.blocks[a.home],
    state = familyStatus(g, a),
    action = contact(g, a);
  const [cue, memory] = callFor(g, a);
  const heading = breeds[a.breed] + " " + a.name;
  const found = state === "已聯絡",
    nearby = g.choices.includes(a);
  return (
    <section className="dispatch">
      <h3>
        {heading}　<small>{state}</small>
      </h3>
      {response && <p role="status">{response}</p>}
      {state === "重逢" || state === "已示警" ? (
        <small>
          {b.name}　{state === "重逢" ? "和家人在營地帳篷裡" : "家人已收到警告"}
        </small>
      ) : (
        <>
          <small>
            {found || g.notes["B" + a.home] || b.visited
              ? b.name
              : b.zone + (b.id % 8 < 4 ? " 1 至 4 號" : " 5 至 8 號")}
            　{b.sign || "門前無吊飾"} · {a.age} 歲
          </small>
          {!found && <p>「{memory}」</p>}
          {blocked ? (
            <small>先離開手記，確認安全再試。</small>
          ) : action ? (
            <>
              {action === "交給家人" && (
                <p>牠會留在帳篷裡，離開隊伍。交接後無法再邀請。</p>
              )}
              {confirm && action === "交給家人" ? (
                <div className="goods">
                  <button onClick={send}>確定讓{a.name}留下</button>
                  <button onClick={() => setConfirm(false)}>再陪我一會</button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    if (action === "交給家人") setConfirm(true);
                    else send();
                  }}
                >
                  {action} · {a.name}
                </button>
              )}
            </>
          ) : found ? (
            <p>
              {a.command
                ? "一起走到海棠里停車場營地，等牠靠近。"
                : "牠喜歡" +
                  items[a.prefer][0] +
                  "。信任 55 可邀請，也可以留牠在原地。"}
              若牠的反應可疑，換一種光線或姿勢再觀察。若失聯，回原住宅核對名牌。
            </p>
          ) : (
            nearby && (
              <p>
                牠就在附近。觀察兩種不同反應，其中一次用
                {cue === "光"
                  ? "手電筒"
                  : cue === "低姿"
                    ? "蹲姿"
                    : "站著關燈，保持安靜"}
                。
              </p>
            )
          )}
        </>
      )}
    </section>
  );
}
export function Families({ g, paint }: { g: Game; paint: () => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(
    () =>
      g.blocks[g.choices.find((a) => a.home >= 0)?.home ?? -1]?.q ??
      g.room?.q ??
      0,
  );
  // Keep the current card in place while the handoff changes g.choices.
  const [near] = useState(() => g.choices);
  if (!g.trip.has("camp")) return null;
  if (!onAir(g))
    return (
      <p>
        停車場貼滿了尋寵啟事。住所安裝雙向電台後，可以在旅程裡接聽家人的留言。
      </p>
    );
  const count = familyCount(g);
  const list = open
    ? g.pets
        .filter((a) => g.blocks[a.home]?.q === q)
        .sort(
          (a, b) =>
            Number(near.includes(b)) - Number(near.includes(a)) ||
            Number(a.home !== g.local) - Number(b.home !== g.local) ||
            a.home - b.home,
        )
    : [];
  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="families"
    >
      <summary>
        營地尋親台　重逢 {count.reunited}　示警 {count.warned}
      </summary>
      {open && (
        <>
          <p>
            這裡有 {count.total} 則尋寵啟事。按留言找門飾，用
            {touch ? "「觀察」" : " R "}
            記錄不同反應，再靠近牠打開這一頁。先聽，別急著餵。
          </p>
          <p>
            若看出異常，通知家人留在營地。牠若已離開，可回原屋核對名牌。護送到停車場的夥伴可以和家人團聚。
          </p>
          <div className="goods">
            {zones.map((zone, i) => (
              <button key={zone} aria-pressed={q === i} onClick={() => setQ(i)}>
                {zone}
              </button>
            ))}
          </div>
          {list.map((a) => (
            <Dispatch key={a.id} a={a} g={g} paint={paint} />
          ))}
        </>
      )}
    </details>
  );
}
