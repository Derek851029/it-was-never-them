import { MapPin } from "lucide-react";
import { entryLabel } from "../simulation/journey";
import { Families } from "./families";
import { familyCount } from "../simulation/families";
import { InvestigationPage } from "./investigations";
import { errands, homes } from "../content/streets";
import { touch } from "./touch";
import { useState } from "react";
import { departures, transmissions } from "../content/campaign";
import type { Game } from "../simulation";
type Props = { g: Game; paint: () => void };
export function Conversations({
  g,
  compact = false,
}: {
  g: Game;
  compact?: boolean;
}) {
  if (!g.conversations.length)
    return compact ? null : (
      <p>
        還沒有交談紀錄。靠近街坊{touch ? "點「交談」" : "按 E"}
        ，這裡會記下對方說的話。
      </p>
    );
  const entries = g.conversations.map((c, i) => (
    <section className="conversation" key={i}>
      <small>
        第 {c.day} 天　{c.time}　{c.place}
      </small>
      <p>{c.text}</p>
    </section>
  ));
  if (!compact) return entries;
  return (
    <details>
      <summary>交談紀錄　{entries.length} 則</summary>
      {entries}
    </details>
  );
}
function Requests({ g, paint }: Props) {
  const [open, set] = useState(false);
  return (
    <details onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        街坊委託　{errands.filter((q) => g.streets.complete(g, q)).length} /{" "}
        {errands.length}
      </summary>
      {open && (
        <>
          <p>
            {touch ? "到達後點委託。" : "到達後按 N 調查委託。"}
            室內要先進門，有暗格時往北牆找。其他案件將隨章節或前案的發現展開。
          </p>
          {g.streets.next(g).map((t) => (
            <section key={t.key}>
              <h3>
                {t.q.name}　{t.i + 1} / {t.q.steps.length}
              </h3>
              <p>
                {t.b.name}　{t.b.house ? homes[t.b.plan] : ""} · {t.label}
              </p>
              {g.streets.getAt(g, t.q.id) && (
                <button
                  onClick={() => {
                    g.streets.inspect(g, t.q.id);
                    paint();
                  }}
                >
                  現場調查 · {t.q.name}
                </button>
              )}
            </section>
          ))}
        </>
      )}
    </details>
  );
}
function JourneyTimes({ g }: { g: Game }) {
  const clock = (s: number) =>
    Math.floor(s / 60) +
    " 分 " +
    String(Math.floor(s % 60)).padStart(2, "0") +
    " 秒";
  return (
    <details>
      <summary>旅程用時　{clock(g.trip.duration(g))}</summary>
      {g.trip.splits(g).map((t) => (
        <p key={t.title}>
          {t.title}　{clock(t.field + t.notes)}
          <br />
          <small>
            街上與室內 {clock(t.field)}　查閱與操作 {clock(t.notes)}
          </small>
        </p>
      ))}
      <small>包含前景查閱手記、地圖與物資管理。暫停與離線不計。</small>
    </details>
  );
}
export function Entries({ g }: { g: Game }) {
  const { log, backPay } = g.trip.book;
  if (!log.length) return null;
  const total = log.reduce((sum, e) => sum + e.reward, 0);
  return (
    <section className="history" aria-label="旅程紀錄">
      <h3>
        旅程紀錄 <span>累計獎金 ${total}</span>
      </h3>
      {!!backPay && (
        <p className="saved-result">含舊進度補發 ${backPay}，已入帳。</p>
      )}
      {log
        .slice()
        .reverse()
        .map((e) => (
          <section key={e.id} className="history-entry">
            <header>
              <strong>{entryLabel(e.id)}</strong>
              {e.reward > 0 && <b className="payout">+${e.reward}</b>}
              <small>
                {e.recovered ? (
                  "舊進度"
                ) : (
                  <>
                    {!!e.chapter && "第 " + e.chapter + " 章 · "}
                    {Math.floor(e.at / 60)}′
                    {String(Math.floor(e.at % 60)).padStart(2, "0")}″
                  </>
                )}
              </small>
            </header>
            <div className="history-place">
              <MapPin size={14} aria-hidden />
              {e.place ?? "舊紀錄 · 地點未記載"}
            </div>
            <p>{e.text}</p>
          </section>
        ))}
    </section>
  );
}
export function Logbook({ g, paint }: Props) {
  const trip = g.trip,
    [channel, set] = useState(-1);
  return (
    <>
      <p className="chapter-note">{trip.chapterNote(g)}</p>
      {trip.pending(g).map((t) => (
        <p key={t.id}>
          ◇　{t.building.name}　{t.label}
        </p>
      ))}
      <InvestigationPage key={trip.chapter} g={g} paint={paint} />
      {trip.solving && (
        <section>
          <h3>哪一條線上有人在說話？</h3>
          <p>
            重讀三份紀錄，找出能聯絡阿禾的線。發出警告會暴露所在，鎖線能保留電力。
          </p>
          <div className="goods">
            {transmissions.map((t, i) => (
              <button
                key={t}
                aria-pressed={channel === i}
                onClick={() => set(i)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="goods">
            {["警告阿禾", "鎖住外線"].map((t, i) => (
              <button
                key={t}
                disabled={channel < 0}
                onClick={() => {
                  trip.decide(g, channel, !i);
                  paint();
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </section>
      )}
      <Requests g={g} paint={paint} />
      <Families g={g} paint={paint} />
      <JourneyTimes g={g} />
      {g.trip.endings.length > 0 && (
        <p>走過的結局　{g.trip.endings.map((d) => d.name).join(" · ")}</p>
      )}
      <Entries g={g} />
    </>
  );
}
export function Ending({ g, paint }: Props) {
  return (
    <>
      <p>三組訊號對上了。備用電只夠傳送一次。</p>
      {departures.map((d) => (
        <section key={d.id}>
          <button
            disabled={d.id === "reply" && !g.trip.resonance(g)}
            onClick={() => {
              g.trip.final(g, d.id);
              paint();
            }}
          >
            {d.label}
          </button>
          <p>
            {d.id === "stay"
              ? "把電留給住所，繼續收容失散的動物。"
              : d.id === "leave"
                ? "讓營地的人與已安置的夥伴先撤離。"
                : "需要先警告阿禾，錄下叫聲並保全所有異變者。"}
          </p>
        </section>
      ))}
    </>
  );
}
export function Recap({ g }: { g: Game }) {
  const saved = g.story.sheltered(g);
  const family = familyCount(g);
  const last = departures.find((d) => d.name === g.end);
  return (
    <>
      {last && (
        <>
          <p>{last.text}</p>
          <p>{g.trip.lastMessage(g, last.id)}</p>
          {family.reunited > 0 && (
            <p>
              營地帳篷裡，{family.reunited} 隻動物和家人一起
              {last.id === "leave" ? "登上了船" : "等到了天亮"}。
            </p>
          )}
          {family.warned > 0 && (
            <p>
              有人把 {family.warned} 張尋寵啟事翻了過去，在紙背寫下「別去找」。
            </p>
          )}
          {g.trip.book.log
            .filter((e) => e.id.startsWith("plan-5-"))
            .map((e) => (
              <p key={e.id}>{e.text}</p>
            ))}
          <p>
            {g.trip.book.decision === "warn"
              ? "阿禾帶著街坊的名冊，逐一點名。"
              : "阿禾始終沒有回來，街坊為她留了一個位置。"}
          </p>
          <p>
            {g.refuge.state.alerted && "收到暗號的兩戶街坊也都平安。"}
            {saved.map((a) => a.name).join("、")}
            {g.end === "最後一班渡輪"
              ? " 跟你一起登船了。"
              : " 在熟悉的燈下等你。"}
          </p>
          {g.pets
            .filter((a) => a.command && !saved.includes(a))
            .map((a) => (
              <p key={a.id}>
                {a.name}　留在{g.blocks[a.room]?.name ?? "街上"}
              </p>
            ))}
        </>
      )}
      <details>
        <summary>
          旅程手記　{g.trip.title} · 第 {g.date} 天
        </summary>
        <p>
          拜訪 {g.blocks.filter((b) => b.visited).length} 處　街坊{" "}
          {g.people.filter((n) => n.relation > 0).length} 人　筆記{" "}
          {Object.keys(g.notes).length} 則　照片 {g.photos.length} 張　倖存者{" "}
          {(g.trip.has("ferry") ? 2 : 0) + (g.trip.has("plan-5-1") ? 3 : 0)} 人
          <br />
          街坊委託 {
            errands.filter((q) => g.streets.complete(g, q)).length
          } / {errands.length}　搜尋 {g.trails.length} 處　設施{" "}
          {g.refuge.state.installed.length} / 7　結局 {g.trip.endings.length} /
          3
        </p>
        {family.reunited + family.heard + family.warned > 0 && (
          <p>
            尋親台　重逢 {family.reunited}　已聯絡 {family.heard}　已示警{" "}
            {family.warned}
          </p>
        )}
        {!!g.trip.chapter && <JourneyTimes g={g} />}
        <Entries g={g} />
      </details>
    </>
  );
}
