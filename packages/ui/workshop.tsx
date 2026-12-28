import { items } from "../content";
import { stations, type Station } from "../simulation/refuge";
import type { Game } from "../simulation";
import { zones } from "../world";
export function Workshop({ g, paint }: { g: Game; paint: () => void }) {
  const r = g.refuge,
    crisis = r.state.crisis;
  const reply = r.reply(g);
  const doIt = (f: () => void) => () => {
    f();
    paint();
  };
  return (
    <section>
      {g.trip.has("alarm-拍門") && (
        <section className="door-story">
          <h3>門外的暗號</h3>
          {reply ? (
            <p>{reply.text}</p>
          ) : (
            <>
              <p>
                門縫下那隻爪子敲了兩下，停了一拍，又敲一下。跟阿禾寫在項圈上的一模一樣。門閂還扣著。
              </p>
              <div className="goods">
                <button onClick={doIt(() => r.answer(g, true))}>
                  多敲一下試探牠
                </button>
                <button onClick={doIt(() => r.answer(g, false))}>
                  屏住呼吸，等牠走
                </button>
              </div>
            </>
          )}
        </section>
      )}
      {crisis && (
        <>
          <h3>危機 · {crisis}</h3>
          <button onClick={doIt(() => r.resolve(g))}>
            {crisis === "拍門"
              ? "搬櫃子抵住門（消耗體力）"
              : "手搖發電（消耗體力，增加飢餓）"}
          </button>
        </>
      )}
      <details>
        <summary>
          據點設施 · 第 {r.grade(g)} 階　{r.state.installed.length} / 7
        </summary>
        <p>
          需要工具箱。優先使用櫃內材料，再用背包。接收器啟用並安裝四件設備後升至第三階。
        </p>
        <div className="goods">
          {(Object.keys(stations) as Station[]).map((k) => {
            const [i, name, description] = stations[k];
            return (
              <section key={k}>
                <button disabled={r.has(k)} onClick={doIt(() => r.build(g, k))}>
                  {r.has(k) ? "✓ " : "建造 "}
                  {name}
                </button>
                <p>
                  {!r.has(k) && items[i][0] + " " + r.available(g, i) + "/1　"}
                  {description}
                </p>
              </section>
            );
          })}
        </div>
      </details>
      {r.grade(g) === 3 && (
        <button
          disabled={r.state.delivery >= g.date}
          onClick={doIt(() => r.supplies(g))}
        >
          領取今日補給
        </button>
      )}
      {r.has("bench") && (
        <button onClick={doIt(() => r.craft(g))}>製作醫藥箱（水、鋁材）</button>
      )}
      {r.has("radio") && (
        <>
          <p>
            異變通報　
            {zones
              .map(
                (name, q) =>
                  name +
                  " " +
                  g.pets.filter(
                    (a) =>
                      a.hp &&
                      a.stage === "Transformed" &&
                      (g.blocks[a.room]?.q ??
                        Number(a.x > 0) + 2 * Number(a.z < 0)) === q,
                  ).length,
              )
              .join("　")}
          </p>
          {g.trip.has("camp") && !r.state.alerted && (
            <button onClick={doIt(() => r.call(g))}>廣播營地暗號</button>
          )}
        </>
      )}
    </section>
  );
}
