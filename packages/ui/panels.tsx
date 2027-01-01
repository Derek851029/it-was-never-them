import { useState } from "react";
import { touch, instructions } from "./touch";
import { Conversations } from "./logbook";
import { catalog } from "../gameplay";
import { Game, marks } from "../simulation";
import { items, breeds, waterId } from "../content";

function Supplies({ g, paint }: { g: Game; paint: () => void }) {
  const [filter, setFilter] = useState(0),
    [count, setCount] = useState(1);
  const buy = g.panel === "商店",
    b = g.pack,
    offered = catalog(g.room?.kind ?? "");
  const entries = items
    .map(([name, price, weight], id) => ({
      name,
      price,
      weight,
      id,
      available: (buy ? g.goods : b.bag)[id],
    }))
    .filter(
      (row) =>
        (buy
          ? offered.includes(row.id)
          : row.available || row.id === b.selected) &&
        (!filter ||
          (filter === 1 && row.id === waterId) ||
          filter === (row.id <= 4 ? 1 : row.id <= 8 ? 2 : 3)),
    );
  const action = (id: number, discard = false) => {
    if (discard) g.discard(id, count);
    else if (buy) g.purchase(id, count);
    else g.use(id);
    paint();
  };
  function usage(id: number) {
    if (id === 12) return g.p.lamp ? "關燈" : "開燈";
    if (id === b.selected) return "◆ 已選";
    if (id === waterId) return "選給動物";
    if (id <= 4) return "選用";
    return id <= 8 ? "使用" : "材料";
  }
  return (
    <>
      {buy && (
        <div className="delivery">
          <strong>
            {g.room?.name}　{g.clock}
          </strong>
          <span>{g.delivery}</span>
        </div>
      )}
      <p className="balance">
        $ {b.cash}　負重 {b.weight.toFixed(1)} / 14 kg　電量 {b.chargePercent}%
      </p>
      <div className="tabs">
        {["全部", "動物", "補給", "工具"].map((s, i) => (
          <button
            key={s}
            aria-pressed={filter === i}
            onClick={() => setFilter(i)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="quantity">
        {buy ? "購買" : "丟棄"}數量
        <button
          aria-label="減少數量"
          disabled={count === 1}
          onClick={() => setCount(count - 1)}
        >
          −
        </button>
        <output>{count}</output>
        <button
          aria-label="增加數量"
          disabled={count === 99}
          onClick={() => setCount(count + 1)}
        >
          ＋
        </button>
      </div>
      <div className="supplies">
        {entries.map(({ id, name, price, weight, available }) => (
          <div key={id}>
            <button
              disabled={buy && !available}
              onClick={() => action(id)}
              aria-pressed={
                buy
                  ? undefined
                  : id === 12
                    ? g.p.lamp
                    : id <= waterId
                      ? id === b.selected
                      : undefined
              }
            >
              <span>
                {name}
                {buy && !available ? " · 售罄" : " × " + available}
              </span>
              <small>
                {buy
                  ? "$" + price * count + " ／ " + count + " 份"
                  : usage(id) + "　" + weight + " kg"}
              </small>
            </button>
            {!buy && id === waterId && (
              <button
                className="drink"
                disabled={!available}
                onClick={() => {
                  g.drink();
                  paint();
                }}
              >
                自己喝
              </button>
            )}
          </div>
        ))}
        {!entries.length && <p>這一類目前沒有物品。</p>}
      </div>
      {!buy && (
        <details>
          <summary>丟棄物品</summary>
          {entries
            .filter(({ id, available }) => id !== 12 && available)
            .map(({ name, id }) => (
              <button key={id} onClick={() => action(id, true)}>
                丟棄{name} × {count}
              </button>
            ))}
        </details>
      )}
      <p className={buy ? "receipt" : undefined} role="status">
        {instructions(g.message)}
      </p>
      {buy && (
        <p>
          {touch ? "關閉後點「離開」回到戶外。" : "Esc 關閉商店，Q 回到戶外。"}
        </p>
      )}
    </>
  );
}
function Notebook({ g, paint }: { g: Game; paint: () => void }) {
  const [section, setSection] = useState(0);
  const notes = Object.entries(g.notes).filter(
    ([id]) =>
      section === 0 ||
      (section === 1 && id.startsWith("A")) ||
      (section === 2 && id.startsWith("B")),
  );
  return (
    <>
      <div className="tabs">
        {["全部", "動物", "門牌", "回音", "照片", "交談"].map((name, i) => (
          <button
            key={i}
            onClick={() => setSection(i)}
            aria-pressed={section === i}
          >
            {name}
          </button>
        ))}
      </div>
      {(section === 0 || section === 5) && (
        <Conversations g={g} compact={section === 0} />
      )}
      {section === 4 ? (
        <>
          <p>只留在本局的最近十六張。{touch ? "點相機" : "按 P"} 拍照。</p>
          <div className="film">
            {g.photos.map((pic, i) => (
              <figure key={i}>
                <img alt={"霧港實景 " + pic.time} src={pic.image} />
                <figcaption>
                  {pic.time}　{pic.place}
                  <br />
                  {g.notes[pic.note]?.name}
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : (
        <>
          {(section === 0 || section === 3) && (
            <>
              {[...g.story.records].map((k) => (
                <p key={k}>
                  <b>{k}</b>　{g.story.relay.detail(k)}
                </p>
              ))}
              {g.director.history.map((e) => (
                <p key={e.at}>◇ {e.text}</p>
              ))}
              {section === 3 &&
                !g.story.records.size &&
                !g.director.history.length && <p>還沒聽到回音。</p>}
            </>
          )}
          {section < 3 && notes.length === 0 && (
            <p>
              靠近動物或門牌{touch ? "點觀察" : "按 R 觀察"}，再換個角度看看。
            </p>
          )}
          {notes.map(([id, n]) => {
            const pic = g.photos.find((p) => p.note === id);
            return (
              <section className="entry" key={id}>
                {pic && <img src={pic.image} alt={n.name} />}
                <h3>{n.name}</h3>
                <select
                  aria-label={n.name + " 研判"}
                  value={n.mark}
                  onChange={(e) => {
                    g.mark(id, e.target.value);
                    paint();
                  }}
                >
                  {marks.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                {n.history.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </section>
            );
          })}
          {section < 2 && (
            <>
              <h3>動物圖鑑</h3>
              {breeds.map((b, i) => (
                <p key={i}>
                  {g.pets.some((a) => a.visits && a.breed === i)
                    ? b
                    : "尚未發現"}
                </p>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}
export function Panels({ g, paint }: { g: Game; paint: () => void }) {
  if (g.panel === "商店" || g.panel === "背包")
    return <Supplies g={g} paint={paint} />;
  if (g.panel === "觀察筆記") return <Notebook g={g} paint={paint} />;
  return null;
}
