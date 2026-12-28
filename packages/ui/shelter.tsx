import { Workshop } from "./workshop";
import { district, zones } from "../world";
import { Conversations, Entries, Logbook, Ending } from "./logbook";
import { touch, instructions } from "./touch";
import { Game } from "../simulation";
import { assigned, beds, role, care } from "../simulation/team";
import { breeds, items } from "../content";
import { leads } from "../simulation/relay";
import { names } from "../simulation/story";
export function Shelter({ g, paint }: { g: Game; paint: () => void }) {
  const s = g.story,
    crew = s.getAllies(g);
  const run = (fn: () => void) => () => {
    fn();
    paint();
  };
  const info = (
    <>
      <p>{instructions(s.goal(g))}</p>
      {g.message &&
        !(g.panel === "住所" && g.refuge.reply(g)?.text === g.message) &&
        !(g.panel === "旅程" && g.trip.book.log.at(-1)?.text === g.message) && (
          <p>{instructions(g.message)}</p>
        )}
    </>
  );
  if (g.panel === "最後的選擇") return <Ending g={g} paint={paint} />;
  if (g.panel === "發射機") {
    const relay = s.relay;
    return (
      <>
        <p>港口仿聲實驗 · 依三份紀錄接通反相信號。</p>
        {leads.map(({ label, options, places }, i) => (
          <section key={label}>
            <h3>{label}</h3>
            <p>{relay.detail(places.find((k) => s.records.has(k))!)}</p>
            <div className="goods">
              {options.map((name, n) => (
                <button
                  key={name}
                  aria-pressed={relay.selection[i] === n}
                  onClick={run(() => relay.choose(g, i, n))}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>
        ))}
        <p role="status">{relay.feedback}</p>
        <button onClick={run(() => relay.cut(g))}>切斷訊號</button>
      </>
    );
  }
  if (g.panel === "夥伴")
    return (
      <>
        {info}
        {g.trip.chapter > 0 && (
          <p>
            外出 {crew.filter(assigned).length} / 2　床位{" "}
            {crew.filter((a) => !assigned(a)).length} / {beds(g)}
            　物資櫃可留糧給已安置夥伴。
          </p>
        )}
        {!crew.length && <p>觀察、餵食和撫摸，信任達 55 可邀請。</p>}
        {!!crew.length && (
          <details>
            <summary>同行與照護</summary>
            <p>
              到門牌附近請牠搜尋，留意警戒時的示警。拾回能多帶一件，鑽探擅找電池，追蹤行動快，聽風能察覺遠處動靜，護衛能擋下更多傷害。靠近後能給水、包紮，休息能平復恐懼。
            </p>
          </details>
        )}
        {crew.map((a) => (
          <section key={a.id}>
            <h3>
              {a.name} · {breeds[a.breed]} ·
              {a.command === "returning"
                ? "返家途中 · " + (g.blocks[a.room]?.name ?? "街上")
                : a.command === "home"
                  ? "已安置"
                  : a.goal === "Follow"
                    ? "跟隨中"
                    : a.room === g.local
                      ? "附近"
                      : (g.blocks[a.room]?.name ?? "街上")}
            </h3>
            <p>
              {a.personality} · {role(a)}　喜歡{items[a.prefer][0]}　親密{" "}
              {Math.round(a.attachment)}
              <br />
              口渴 {Math.round(a.thirst)}　恐懼 {Math.round(a.fear)}　生命{" "}
              {Math.round(a.hp)}　精力 {Math.round(a.energy)}　飢餓{" "}
              {Math.round(a.hunger)}　信任 {a.trust}
            </p>
            <div className="goods">
              {["跟隨", "等待", "休息", "返回據點", "搜尋", "警戒"].map(
                (m, i) => (
                  <button
                    key={m}
                    onClick={run(() =>
                      s.command(
                        g,
                        a,
                        ["follow", "wait", "rest", "home", "search", "guard"][
                          i
                        ],
                      ),
                    )}
                  >
                    {m}
                  </button>
                ),
              )}
              {a.thirst > 0 && (
                <button onClick={run(() => care(g, a, 5))}>給水</button>
              )}
              {a.hp < 100 && (
                <button onClick={run(() => care(g, a, 8))}>包紮</button>
              )}
            </div>
            <p>
              {a.command === "guard"
                ? "警戒中"
                : a.command === "search"
                  ? "循跡中"
                  : a.command === "wait"
                    ? "等候中"
                    : a.command === "rest"
                      ? "休息中"
                      : ""}
              　{a.memory.slice(-3).join(" · ")}
            </p>
          </section>
        ))}
      </>
    );
  if (g.panel === "旅程")
    return (
      <>
        <h3>{g.trip.chapter ? g.trip.title : names[s.phase(g)]}　／　霧港</h3>
        {info}
        <Conversations g={g} compact />
        {g.trip.chapter ? <Logbook g={g} paint={paint} /> : <Entries g={g} />}
        {touch ? (
          <p>
            點背包選食物或飲用水，蹲下靠近動物。先觀察再餵食、給水或撫摸，信任達
            55 後可邀請。點暫停查看夥伴與筆記。
          </p>
        ) : (
          <>
            <p>Tab 背包　M 地圖　J 筆記　K 夥伴</p>
            <p>
              1–5 選擇食物，6 選飲用水。R 觀察，G 餵食或給水，H 撫摸，T 邀請。Q
              離開室內。
            </p>
          </>
        )}
        <p>
          進入住宅後{touch ? "點「搜集」" : "按 L 搜集"}，每戶都有機會找到物資。
        </p>
        {g.discovered.size > 0 && (
          <>
            <p>
              {touch ? "搜集　脈衝" : "L 搜集　X 脈衝"}　共振彈 ×{" "}
              {g.pack.bag[11]}。面向 6 公尺內的怪物，第一發擊暈，第二發擊退。
            </p>
            {Array.from(g.discovered).map((id) => (
              <p key={id}>
                異常目擊 • {g.blocks[g.pets[id].home]?.name ?? "街上"}
              </p>
            ))}
          </>
        )}
        {g.broadcast.map((m, i) => (
          <p key={i}>{m}</p>
        ))}
        {s.level >= 2 &&
          leads.map((l) => (
            <p key={l.label}>
              {l.label}　{l.places.join(" ／ ")}
            </p>
          ))}
        {Array.from(s.records).map((k) => (
          <p key={k}>
            {k} • {s.relay.detail(k)}
          </p>
        ))}
        {g.director.history.slice(0, 6).map((e) => (
          <p key={e.at}>
            耳聞 · {g.blocks[e.room]?.name ?? zones[district(e)] + "街道"}　
            {e.text}
          </p>
        ))}
      </>
    );
  if (g.panel === "住所")
    return (
      <>
        {info}
        {!s.level ? (
          <button onClick={run(() => s.base(g, "建立"))}>建立安全據點</button>
        ) : (
          <>
            <p>
              據點 Lv.{g.refuge.grade(g)}　安置 {s.sheltered(g).length}{" "}
              隻　工具耐久 {g.pack.durability} / 6
            </p>
            <Workshop g={g} paint={paint} />
            <div className="goods">
              {["休息", "製作", "維修", "升級"].map((v, i) =>
                i === 3 && s.level === 2 ? null : (
                  <button key={v} onClick={run(() => s.base(g, v))}>
                    {["包紮與休息", "製作共振彈", "維修工具", "升級接收器"][i]}
                  </button>
                ),
              )}
            </div>
            <p>
              包紮消耗飲用水。製作、升級各需工具與鋁材一份。維修消耗一份鋁材。
            </p>
            {g.trip.chapter >= 4 && (
              <section>
                <h3>偵測工作台</h3>
                <p>
                  屏蔽網 {Number(g.trip.has("foil"))}　換能器{" "}
                  {Number(g.trip.has("lens"))}　鹽晶{" "}
                  {Number(g.trip.has("salt"))}
                </p>
                {g.trip.book.receiver < 2 ? (
                  <button onClick={run(() => g.trip.research(g))}>
                    {g.trip.book.receiver ? "用鹽晶校準" : "製作偵測器"}
                  </button>
                ) : (
                  <p>已校準，靠近門口可判斷異波數量。</p>
                )}
              </section>
            )}
            <h3>物資櫃</h3>
            <div className="goods">
              {items.map(([name], i) =>
                i === 12 ? null : (
                  <section key={i}>
                    {g.pack.bag[i] > 0 && (
                      <button onClick={run(() => s.store(g, i, true))}>
                        存 {name} × {g.pack.bag[i]}
                      </button>
                    )}
                    {s.storage[i] > 0 && (
                      <button onClick={run(() => s.store(g, i, false))}>
                        取 {name} × {s.storage[i]}
                      </button>
                    )}
                  </section>
                ),
              )}
            </div>
          </>
        )}
      </>
    );
  return null;
}
