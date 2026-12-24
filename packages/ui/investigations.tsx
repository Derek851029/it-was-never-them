import { Fragment, useRef } from "react";
import {
  dossiers,
  collars,
  parcels,
  shifts,
  messages,
} from "../content/investigations";
import { water, lines, runs, routeMark } from "../simulation/investigations";
import type { Game } from "../simulation";

export function InvestigationPage({
  g,
  paint,
}: {
  g: Game;
  paint: () => void;
}) {
  const task = g.trip.investigation,
    ch = g.trip.chapter,
    page = dossiers[ch - 1];
  const root = useRef<HTMLElement>(null);
  if (!task.active(g)) return null;
  const d = task.sheet(g),
    a = task.cells(g),
    solved = task.solved(g);
  const choose = (i: number, n?: number) => {
    task.change(g, i, n);
    paint();
  };
  const wet = ch === 4 ? water(a) : null;
  const top = () => {
    paint();
    requestAnimationFrame(() =>
      root.current?.closest("article")?.scrollTo({ top: 0 }),
    );
  };
  return (
    <section className="dossier" ref={root} aria-label={page.title}>
      <div className="file-no">
        霧港互助會　／　調查 0{ch}　{solved ? "已核對" : "草稿"}
      </div>
      <h3>{page.title}</h3>
      {solved ? (
        <>
          <p>{page.result}</p>
          {"choices" in page && (
            <>
              <small>選擇後會記入這趟旅程。</small>
              {page.choices.map(([name, desc], i) => (
                <button
                  className="file-choice"
                  key={name}
                  onClick={() => {
                    task.choose(g, i);
                    top();
                  }}
                >
                  <strong>{name}</strong>
                  <span>{desc}</span>
                </button>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <p>{page.intro}</p>
          <p className="directions">{page.task}</p>
          {ch === 1 && (
            <>
              <div className="roster">
                {shifts.map((label, i) => (
                  <Fragment key={label}>
                    <span>{label}</span>
                    {[collars, parcels].map((list, k) => (
                      <select
                        key={k}
                        aria-label={label + (k ? "物件" : "項圈")}
                        value={a[i + 6 * k]}
                        onChange={(e) =>
                          choose(i + 6 * k, Number(e.target.value))
                        }
                      >
                        <option value="-1">{k ? "物件" : "項圈"}</option>
                        {list.map((t, j) => (
                          <option key={t} value={j}>
                            {t}
                          </option>
                        ))}
                      </select>
                    ))}
                  </Fragment>
                ))}
              </div>
              <details open>
                <summary>收據和錄影抄本</summary>
                {d.clues.map((c) => (
                  <p key={c}>{c}</p>
                ))}
              </details>
            </>
          )}
          {ch === 2 && (
            <>
              <p>
                原帶　
                {a
                  .map((v) => String.fromCharCode(65 + d.cards.indexOf(v)))
                  .join(" → ") || "空白"}
              </p>
              {d.cards.map((v, i) => (
                <button
                  key={v}
                  aria-pressed={a.includes(v)}
                  className="strip"
                  onClick={() => choose(v)}
                >
                  <b>
                    {String.fromCharCode(65 + i)}
                    {a.includes(v) ? " · " + (a.indexOf(v) + 1) : ""}
                  </b>
                  <span>{messages[v]}</span>
                </button>
              ))}
            </>
          )}
          {ch === 3 && (
            <>
              <div className="sheet trail">
                {Array.from({ length: 36 }, (_, i) => {
                  const mark = routeMark(d.solution, i);
                  return (
                    <button
                      key={i}
                      disabled={mark === "×"}
                      aria-label={"巷道 " + (i + 1) + " " + mark}
                      aria-pressed={a.includes(i)}
                      className={a.at(-1) === i ? "here" : ""}
                      onClick={() => choose(i)}
                    >
                      {mark || (a.includes(i) ? a.indexOf(i) + 1 : "·")}
                    </button>
                  );
                })}
              </div>
              <p>
                已巡 {a.length} / {d.solution.length}　
                {a
                  .map((i) => routeMark(d.solution, i))
                  .filter(Boolean)
                  .join(" → ")}
              </p>
            </>
          )}
          {wet && (
            <>
              <div className="sheet pipes">
                {a.map((v, i) => (
                  <button
                    key={i}
                    className={i === 14 ? "here" : ""}
                    aria-label={"管線 " + (i + 1) + " " + lines[v]}
                    aria-pressed={wet.wet.has(i)}
                    onClick={() => choose(i)}
                  >
                    <svg viewBox="0 0 40 40" aria-hidden="true">
                      {["20 0", "40 20", "20 40", "0 20"].map((end, k) =>
                        v & (1 << k) ? (
                          <path
                            d={"M20 20 L" + end}
                            key={k}
                            stroke="currentColor"
                            strokeWidth="5"
                          />
                        ) : null,
                      )}
                      <circle
                        cx="20"
                        cy="20"
                        r={i === 14 ? 9 : 4}
                        fill="currentColor"
                      />
                    </svg>
                  </button>
                ))}
              </div>
              <p>
                已排水 {wet.wet.size} / 36　未接合 {wet.leaks} 口
              </p>
            </>
          )}
          {ch === 5 && (
            <div className="lantern-wrap">
              <div className="sheet lantern">
                <span>燈</span>
                {shifts8.map((i) => (
                  <span key={i}>
                    {runs(d.solution.filter((_, j) => j % 8 === i))
                      .split(" ")
                      .join("\n")}
                  </span>
                ))}
                {shifts8.map((i) => (
                  <Fragment key={i}>
                    <span>{runs(d.solution.slice(i * 8, i * 8 + 8))}</span>
                    {a.slice(i * 8, i * 8 + 8).map((v, j) => (
                      <button
                        key={j}
                        aria-pressed={v === 1}
                        aria-label={
                          "燈格 " +
                          (i * 8 + j + 1) +
                          " " +
                          ["空白", "亮", "叉"][v]
                        }
                        onClick={() => choose(i * 8 + j)}
                      >
                        {["", "◆", "×"][v]}
                      </button>
                    ))}
                  </Fragment>
                ))}
              </div>
            </div>
          )}
          <div className="file-tools">
            <button
              onClick={() => {
                task.check(g);
                if (task.solved(g)) top();
                else paint();
              }}
            >
              核對紀錄
            </button>
            <button
              onClick={() => {
                task.clear(g);
                paint();
              }}
            >
              重填本頁
            </button>
          </div>
          {task.feedback && (
            <p aria-live="polite" className="file-echo">
              {task.feedback}
            </p>
          )}
          <details>
            <summary>看看鉛筆痕</summary>
            <p>{page.tip}</p>
            <button
              onClick={() => {
                task.help(g);
                paint();
              }}
            >
              提示一處
            </button>
          </details>
        </>
      )}
    </section>
  );
}
const shifts8 = Array.from({ length: 8 }, (_, i) => i);
