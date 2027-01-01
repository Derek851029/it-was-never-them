import { ExportJourney } from "./export";
import { profiles, downloadProfile } from "../shared/field-meter";
import { lazy, Suspense } from "react";
import { useState, useRef, useEffect, useCallback } from "react";
import { create } from "zustand";
import {
  PawPrint,
  Settings2,
  BookOpen,
  Clock3,
  Heart,
  Footprints,
  Sandwich,
} from "lucide-react";
import { Entries, Recap } from "./logbook";
import { Shelter } from "./shelter";
import { Panels } from "./panels";
import { items } from "../content";
import { MapView } from "./map";
import { Game, defaults } from "../simulation";
import { Archive, explain, type Entry } from "../simulation/archive";
import { restore } from "../simulation/snapshot";
import { Saves, list, useSaving } from "./saves";
import { Confirm, type Prompt } from "./confirm";
import { configured, useCloud } from "./cloud";
import { fresh } from "../shared";
import "./style.css";
import { touch, instructions, Controls } from "./touch";
const Debug = import.meta.env.DEV ? lazy(() => import("./debug")) : null;
const useFrame = create<{ frame: number }>(() => ({ frame: 0 }));
const repaint = () => useFrame.setState((s) => ({ frame: s.frame + 1 }));
const labels = {
  sensitivity: "轉向靈敏度",
  fov: "視野",
  quality: "畫質",
  volume: "總音量",
  ambient: "環境",
  music: "音樂（未配置）",
  shake: "晃動幅度",
  deadzone: "搖桿死區",
  sfx: "音效",
  day: "每日分鐘",
  difficulty: "難度",
};
function Mission({ g, open }: { g: Game; open: () => void }) {
  if (!touch && !g.config.hints) return null;
  const objective = g.config.hints === 2 ? g.story.objective(g) : null;
  const content = objective ? (
    <>
      <strong>
        <span className="chapter">任務</span>
        {objective.title}
        {!touch && (
          <span className="journal-key">
            {g.trip.chapter ? "第 " + g.trip.chapter + " 章 · " : ""}V 旅程
          </span>
        )}
      </strong>
      <span className="mission-detail">{instructions(objective.detail)}</span>
    </>
  ) : touch ? (
    "旅程"
  ) : (
    "V 旅程"
  );
  return touch ? (
    <button className="mission" onClick={open}>
      {content}
    </button>
  ) : (
    <div className="mission">{content}</div>
  );
}

export function App() {
  useFrame();
  const [id] = useState(fresh),
    [settings] = useState(() => ({ ...defaults, quality: touch ? 0 : 1 })),
    [localEntries, changeEntries] = useState(() => {
      if (configured) {
        try {
          localStorage.getItem("fog.trip.1");
          return [];
        } catch {
          return list();
        }
      }
      return list();
    }),
    [archive, bind] = useState<Archive>(),
    [game, play] = useState<Game>(),
    [menu, set] = useState(""),
    [ready, load] = useState(""),
    [lost, contextLost] = useState(false),
    canvas = useRef<HTMLCanvasElement>(null);
  const config = game?.config ?? settings;
  const [prompt, ask] = useState<Prompt>();
  const active = useRef<Game | undefined>(undefined);
  const cloud = useCloud(!!localEntries[0]?.blocked);
  const entries = cloud?.entries ?? localEntries;
  const update = useCallback(() => changeEntries(list()), []);
  useEffect(() => {
    if (game || cloud) return;
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith("fog.trip.")) update();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [game, cloud, update]);
  useSaving(game, archive, repaint, !!cloud);
  const latest = entries
    .filter((e) => e.file)
    .sort((a, b) => b.file!.savedAt - a.file!.savedAt)[0];
  function launch(g: Game, a: Archive) {
    active.current = g;
    load("正在前往霧港…");
    set("");
    contextLost(false);
    bind(a);
    play(g);
  }
  const canSave = !!game && (game.end ? game.end !== "迷失霧港" : game.safe);
  async function manualSave(after?: () => void) {
    if (!game || !archive || !canSave || cloud?.busy) return;
    if (!cloud) {
      archive.save(game, "manual");
      repaint();
      return;
    }
    archive.status = "正在儲存到雲端…";
    repaint();
    try {
      const panel = game.panel;
      const entry = await cloud.change(archive.entry, archive.prepare(game));
      if (active.current !== game) return;
      archive.accepted(entry);
      if (panel === game.panel) after?.();
    } catch (error) {
      if (active.current !== game) return;
      archive.status = explain(error);
      if (after)
        ask({
          question: archive.status + "。仍要離開並捨棄未儲存進度？",
          action: "不存檔離開",
          proceed: after,
        });
    }
    repaint();
  }
  function leave(proceed: () => void, restart = false) {
    if (game && archive && (cloud || (!lost && !ready))) {
      const action = restart ? "重新開始" : "返回主選單";
      if (cloud && archive.unsaved(game)) {
        ask({
          question:
            "還有進度未存到雲端。" +
            (canSave
              ? "離開前要存檔嗎？"
              : "附近不安全，離開會失去未儲存的進度。"),
          action: "不存檔" + action,
          proceed,
          save:
            canSave && !cloud.busy ? () => void manualSave(proceed) : undefined,
        });
        return;
      }
      if (!cloud && !game.end && !archive.save(game)) {
        ask({
          question: archive.status + "。仍要離開？",
          action: "不存檔" + action,
          proceed,
        });
        return;
      }
    }
    proceed();
  }
  function home() {
    leave(() => {
      Object.assign(settings, config);
      contextLost(false);
      active.current = undefined;
      play(undefined);
      bind(undefined);
      set("");
      load("");
      if (!cloud) update();
      else if (!cloud.busy) void cloud.request();
    });
  }
  function resume(e: Entry) {
    if (e.file)
      launch(restore(e.file.state), new Archive(e, cloud?.library.store));
  }
  const classic = useRef(false);
  function createGame(e: Entry) {
    const seed = import.meta.env.DEV
      ? new URLSearchParams(location.search).get("seed")
      : null;
    const g = new Game(seed === null ? fresh() : Number(seed) >>> 0, {
        ...config,
      }),
      a = new Archive(e, cloud?.library.store);
    if (!classic.current) g.trip.begin(g);
    if (cloud) a.remember(g, true);
    else if (!a.save(g, "new") && !e.empty && !e.blocked) {
      ask({ question: a.status, action: "重讀欄位", proceed: update });
      update();
      return;
    }
    launch(g, a);
  }
  function begin(short = game?.trip.chapter === 0) {
    classic.current = short;
    // Saving before a restart can fill the very slot that was empty
    // when the player tapped Restart. Pick a slot only after that choice.
    if (cloud && game) leave(startNext, true);
    else startNext();
  }
  function startNext() {
    const all = cloud ? cloud.library.list() : list(),
      empty = all.find((e) => e.empty || e.blocked);
    if (empty) {
      if (cloud) createGame(empty);
      else leave(() => createGame(empty), true);
    } else if (game && archive) {
      ask({
        question: cloud
          ? "三個欄位已滿。重新開始後，下次手動存檔會取代目前欄位與備份。"
          : "三個欄位已滿。覆蓋目前欄位與備份，重新開始？",
        action: "確認重新開始",
        proceed: () => createGame(archive.entry),
      });
    } else {
      if (!cloud) update();
      set("存檔管理");
    }
  }
  const finished = !!game?.end && !game.falling;
  useEffect(() => {
    if (!game || finished || lost) return;
    const c = new AbortController();
    import("../engine")
      .then(({ start }) =>
        c.signal.aborted
          ? undefined
          : start(canvas.current!, game, repaint, c.signal, () =>
              contextLost(true),
            ),
      )
      .then((result) => {
        if (result && !c.signal.aborted) load("");
      })
      .catch((e) => {
        console.error(e);
        if (!c.signal.aborted) load("初始化失敗，請檢查 WebGL 支援");
      });
    return () => c.abort();
  }, [game, finished, lost]);
  const reading =
    game && !game.end && !game.panel ? game.trip.reading(game) : "";
  const p = game?.p,
    panel = game ? game.panel : menu;
  function open(s = "") {
    if (game) {
      game.panel = s;
      repaint();
    } else set(s);
  }
  return (
    <main
      data-session={id}
      data-touch={touch}
      className={finished ? "conclusion" : game?.evacuated ? "crisis" : ""}
    >
      {prompt && <Confirm prompt={prompt} close={() => ask(undefined)} />}
      {!game ? (
        <section className="title" inert={!!panel}>
          <div className="brand">
            <PawPrint size={18} /> 霧 港　／　第一人稱探索
          </div>
          <h1>牠不是牠</h1>
          <small>IT WAS NEVER THEM</small>
          <nav>
            {latest && (
              <button disabled={cloud?.initial} onClick={() => resume(latest)}>
                繼續遊戲 <span>欄位 {latest.slot}</span>
              </button>
            )}
            <button disabled={cloud?.initial} onClick={() => begin(false)}>
              開始新遊戲 <span>五章旅程　⟶</span>
            </button>
            <button
              onClick={() => {
                classic.current = false;
                if (!cloud) update();
                set("存檔管理");
              }}
            >
              存檔管理
            </button>
            <button disabled={cloud?.initial} onClick={() => begin(true)}>
              原版短篇
            </button>
            <button onClick={() => set("設定")}>
              <Settings2 />
              遊戲設定
            </button>
            <button onClick={() => set("操作")}>
              <BookOpen />
              操作說明
            </button>
          </nav>
          <footer>
            {entries[0].blocked
              ? "瀏覽器禁止儲存 · 可匯出旅程"
              : (cloud?.label ?? "自動存檔 · 僅此瀏覽器")}
            　
            <a
              href="/credits.txt"
              target="_blank"
              rel="noreferrer"
              style={{ color: "inherit" }}
            >
              素材署名
            </a>
          </footer>
        </section>
      ) : (
        <>
          {!finished && !lost && <canvas ref={canvas} />}
          {lost ? (
            <aside>
              <article>
                <h2>繪圖已中斷</h2>
                <p>遊戲已暫停。{archive?.status}</p>
                <button
                  onClick={() => {
                    load("正在恢復霧港…");
                    contextLost(false);
                  }}
                >
                  重建畫面
                </button>
                <button onClick={home}>返回主選單</button>
              </article>
            </aside>
          ) : game.falling ? (
            <div className="last-bite" aria-label="怪物撲擊" />
          ) : ready ? (
            <aside>
              {ready}
              <button onClick={home}>返回主選單</button>
            </aside>
          ) : (
            p &&
            !finished && (
              <>
                {game.wound > game.time && <div className="damage" />}
                {game.story.cool > game.time && (
                  <div key={game.story.cool} className="pulse-wave" />
                )}
                <div className="dot" />
                {game.near.some((a) => a.goal === "撲擊") && (
                  <strong className="attack">快閃開</strong>
                )}
                <div className="field-status">
                  <Mission g={game} open={() => open("旅程")} />
                  <div className="clock">
                    <time aria-label="遊戲時間" dateTime={game.clock}>
                      <Clock3 aria-hidden="true" />第 {game.date} 天{" "}
                      <b>{game.clock}</b>
                    </time>
                    {game.weather}　
                    {game.trip.book.below
                      ? "地下泵房"
                      : (game.room?.name ?? "霧港")}
                    {reading && "　" + reading}
                    {p.noise > 4 ? "　奔跑" : p.low ? "　低姿" : ""}
                    {touch && game.resident && !game.resident.away
                      ? "　警戒 " + Math.floor(game.resident.alert)
                      : ""}
                    {game.room?.store && (
                      <span className="store-timer">{game.shopStatus}</span>
                    )}
                  </div>
                  {archive && !panel && archive.status && (
                    <span
                      className={
                        "ink-save " +
                        (archive.status.includes("存檔完成")
                          ? "done"
                          : "failed")
                      }
                      key={archive.entry.file?.savedAt}
                      aria-live="polite"
                    >
                      {archive.status.includes("存檔完成")
                        ? "✓ 欄位 " + archive.entry.slot + " 已存檔"
                        : archive.status}
                    </span>
                  )}
                  <div className="hud">
                    <Heart aria-label="生命值" />
                    {Math.ceil(p.hp)} <Footprints aria-label="體力" />
                    {Math.ceil(p.stamina)} <Sandwich aria-label="飢餓值" />
                    {Math.floor(p.hunger)}
                    {game.trip.payout.until > game.time && (
                      <strong className="payout" aria-live="polite">
                        獎金 +${game.trip.payout.amount}
                      </strong>
                    )}
                  </div>
                </div>
                {touch ? (
                  !panel && <Controls g={game} paint={repaint} />
                ) : (
                  <>
                    <div className="quick">
                      1–6　{items[game.pack.selected][0]} ×{" "}
                      {game.pack.bag[game.pack.selected]}　Tab 背包
                      {game.resident && !game.resident.away
                        ? "　警戒 " + Math.floor(game.resident.alert)
                        : ""}
                    </div>
                    {game.prompt && <div className="tip">{game.prompt}</div>}
                  </>
                )}
              </>
            )
          )}
        </>
      )}
      {!lost && !ready && (panel || finished) && (
        <aside>
          <article
            key={panel}
            className={panel === "地圖" ? "atlas" : undefined}
          >
            {touch && panel === "設定" && (
              <div className="settings-nav tabs">
                <button onClick={home}>返回主選單</button>
                {game && <button onClick={() => open("暫停")}>回到暫停</button>}
                <button aria-label="關閉" onClick={() => open()}>
                  ×
                </button>
              </div>
            )}
            {touch && panel !== "設定" && !game?.end && (
              <button
                className="close"
                aria-label="關閉"
                onClick={() => open()}
              >
                ×
              </button>
            )}
            <h2>{game?.end || panel}</h2>
            {panel === "存檔管理" && (
              <Saves
                ask={ask}
                cloud={cloud}
                entries={entries}
                update={update}
                begin={createGame}
                resume={resume}
              />
            )}
            {game?.end === "迷失霧港" && archive?.canRetry && (
              <button onClick={() => launch(archive.retry()!, archive)}>
                回到安全檢查點
              </button>
            )}
            {game?.end && !!game.trip.chapter && <Recap g={game} />}
            {game?.end === "天亮以前" && <Entries g={game} />}
            {game?.end && game.end !== "迷失霧港" && !!game.trip.chapter && (
              <p className="saved-result">
                {archive?.status.includes("存檔完成")
                  ? "已收進手記。繼續遊戲可從發射機前再做選擇。"
                  : archive?.status || (cloud && "請手動存檔以保留結局。")}
              </p>
            )}
            {game?.end === "天亮以前" && <p>{game.story.epilogue(game)}</p>}
            {game?.end && (
              <p>
                生存 {Math.floor(game.time)} 秒　探索 {game.zones.size} 里　住宅{" "}
                {game.blocks.filter((b) => b.visited && b.house).length} 戶
                <br />
                餵食 {game.fed.size}　信任{" "}
                {game.pets.filter((a) => a.trust >= 55).length}　發現異常{" "}
                {game.discovered.size}
                <br />
                安置 {game.story.sheltered(game).length}
                {"　"}擊退 {game.story.kills}
                {"　"}回音 {game.story.records.size} / 3
              </p>
            )}
            {Debug && panel === "Debug" && game && (
              <Suspense fallback="載入中">
                <Debug g={game} paint={repaint} restart={begin} />
              </Suspense>
            )}
            {game && !game.end && <Shelter g={game} paint={repaint} />}
            {game && !game.end && <Panels g={game} paint={repaint} />}
            {panel === "地圖" && game && <MapView g={game} />}
            {panel === "設定" && (
              <>
                <label>
                  旅程提示
                  <select
                    value={config.hints}
                    onChange={(e) => {
                      config.hints = Number(e.target.value);
                      repaint();
                    }}
                  >
                    <option value={2}>情境教學與目標</option>
                    <option value={1}>只顯示旅程入口</option>
                    <option value={0}>隱藏目標</option>
                  </select>
                </label>
                {Object.entries(labels).map(([k, v]) => {
                  const key = k as keyof typeof labels;
                  if (k === "quality")
                    return (
                      <label key={k}>
                        {v}
                        <select
                          value={config.quality}
                          onChange={(e) => {
                            config.quality = Number(e.target.value);
                            repaint();
                          }}
                        >
                          <option value={0}>自動畫質</option>
                          <option value={-1}>行動低耗</option>
                          <option value={0.55}>低</option>
                          <option value={0.8}>中</option>
                          <option value={1}>高</option>
                        </select>
                      </label>
                    );
                  return (
                    <label key={k}>
                      {v}{" "}
                      <input
                        type="range"
                        min={
                          k === "sensitivity"
                            ? 0.2
                            : k === "fov"
                              ? 52
                              : k === "day"
                                ? 8
                                : k === "difficulty"
                                  ? 0.5
                                  : 0
                        }
                        max={
                          k === "deadzone"
                            ? 0.38
                            : k === "fov"
                              ? 105
                              : k === "day"
                                ? 60
                                : k === "sensitivity"
                                  ? 3
                                  : k === "difficulty"
                                    ? 2
                                    : 1
                        }
                        step={
                          k === "deadzone"
                            ? 0.02
                            : k === "fov" || k === "day"
                              ? 1
                              : 0.1
                        }
                        value={config[key]}
                        onChange={(e) => {
                          if (game && k === "day")
                            game.setDayLength(+e.target.value);
                          else config[key] = +e.target.value;
                          repaint();
                        }}
                      />
                      {config[key]}
                    </label>
                  );
                })}
                {(["bob", "blur"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      config[k] = !config[k];
                      repaint();
                    }}
                  >
                    {k === "bob" ? "步伐晃動" : "動態模糊"}　
                    {config[k] ? "開" : "關"}
                  </button>
                ))}
              </>
            )}
            {panel === "操作" && touch && (
              <p>
                左下搖桿控制方向和速度，推到底奔跑。滑動畫面轉向。點蹲下可悄悄接近動物。
                <br />
                點搖桿上方的手電筒開關燈，移動時也能點。沒電時，在背包使用電池。
                <br />
                到超市門口點「進門」，再點「購物」。點背包選食物，靠近動物先觀察再餵食。
                <br />
                牠口渴時，在背包選「飲用水」，回到牠身邊點「給水」。玩家要喝水可點「自己喝」。
                <br />
                點「調查」取得主線線索，「委託」處理街坊的請求。點上方目標查看旅程。從暫停選單開啟筆記、夥伴和設定。
              </p>
            )}
            {panel === "操作" && !touch && (
              <p>
                點擊畫面鎖定滑鼠，或拖曳、用方向鍵轉向。
                <br />
                WASD 移動　Shift 奔跑　C 蹲下　空白 跳躍
                <br />F 手電筒　Esc 暫停
                <br />E 進入／購物／交談　Q 離開　R 觀察　Z 切換目標
                <br />
                1–5 選食物　6 選飲用水　G 餵食或給水　H 撫摸
                <br />J 筆記　P 拍照　M 地圖　Tab 背包
                <br />V 旅程　T 邀請　K 夥伴　L 搜集　X 脈衝
                <br />B 調查主線　N 街坊委託。先在超市找輪值表。
              </p>
            )}
            {panel === "操作" && (
              <p>
                面向 6 公尺內的變形怪物，{touch ? "點「脈衝」" : "按 X"}
                消耗一發共振彈，擊暈 2.4 秒。冷卻 0.55
                秒後再命中一次可擊退。共振彈可到工廠搜集或在據點製作。
              </p>
            )}
            {panel === "操作" && cloud && (
              <p>
                進度只在手動存檔時上傳。到安全處後，從暫停選單選「手動存檔至雲端」，看到「手動存檔完成」後再關閉網頁。
              </p>
            )}
            {game &&
              archive &&
              (panel === "暫停" || (cloud && game.end && canSave)) && (
                <>
                  <p role="status">
                    {archive.status ||
                      (cloud ? "僅手動儲存到雲端 · 欄位 " : "欄位 ") +
                        archive.entry.slot}
                    　
                    {cloud && !archive.status && cloud.busy && (
                      <span>{cloud.label}　</span>
                    )}
                    {!canSave && "脫離危險並落地後可手動儲存"}
                  </p>
                  <div className="tabs">
                    <button
                      disabled={!canSave || cloud?.busy}
                      onClick={() => void manualSave()}
                    >
                      {cloud ? "手動存檔至雲端" : "手動存檔"}
                    </button>
                    <ExportJourney archive={archive} game={game} />
                    {import.meta.env.DEV && profiles.has(game) && (
                      <button onClick={() => downloadProfile(game)}>
                        匯出效能取樣
                      </button>
                    )}
                  </div>
                </>
              )}
            {panel === "暫停" && (
              <div className="goods">
                {["旅程", "觀察筆記", "夥伴", "操作", "設定"].map((v) => (
                  <button key={v} onClick={() => open(v)}>
                    {v}
                  </button>
                ))}
              </div>
            )}
            {!game?.end && (
              <button onClick={() => open()}>
                {game ? "回到街坊" : "返回"}
              </button>
            )}
            {game && (
              <>
                <button onClick={() => begin()}>重新開始</button>
                {!(touch && panel === "設定") && (
                  <button onClick={home}>返回主選單</button>
                )}
              </>
            )}
          </article>
        </aside>
      )}
    </main>
  );
}
