import { lazy, Suspense } from "react";
import { useState, useRef, useEffect } from "react";
import { create } from "zustand";
import {
  PawPrint,
  Settings2,
  BookOpen,
  Heart,
  Footprints,
  Wheat,
} from "lucide-react";
import { Shelter } from "./shelter";
import { Panels } from "./panels";
import { items } from "../content";
import { MapView } from "./map";
import { Game, defaults } from "../simulation";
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
export function App() {
  useFrame();
  const [id] = useState(fresh),
    [config] = useState(() => ({ ...defaults })),
    [game, play] = useState<Game>(),
    [menu, set] = useState(""),
    [ready, load] = useState(""),
    canvas = useRef<HTMLCanvasElement>(null);
  function begin() {
    load("正在前往霧港…");
    set("");
    play(
      new Game(
        import.meta.env.DEV && location.search.includes("seed=")
          ? Number(new URLSearchParams(location.search).get("seed"))
          : fresh(),
        config,
      ),
    );
  }
  const finished = !!game?.end;
  useEffect(() => {
    if (!game || finished) return;
    const c = new AbortController();
    import("../engine")
      .then(({ start }) =>
        c.signal.aborted
          ? undefined
          : start(canvas.current!, game, repaint, c.signal),
      )
      .then((result) => {
        if (result && !c.signal.aborted) load("");
      })
      .catch((e) => {
        console.error(e);
        if (!c.signal.aborted) load("初始化失敗，請檢查 WebGL 支援");
      });
    return () => c.abort();
  }, [game, finished]);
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
      {!game ? (
        <section className="title">
          <div className="brand">
            <PawPrint size={18} /> 霧 港　／　第一人稱探索
          </div>
          <h1>牠不是牠</h1>
          <small>IT WAS NEVER THEM</small>
          <nav>
            <button onClick={begin}>
              開始新遊戲 <span>⟶</span>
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
            每次出發都是新的旅程　·　本局不會存檔　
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
          {!finished && <canvas ref={canvas} />}
          {ready ? (
            <aside>
              {ready}
              <button onClick={() => play(undefined)}>返回主選單</button>
            </aside>
          ) : (
            p &&
            !finished && (
              <>
                {game.wound > game.time && <div className="damage" />}
                <div className="dot" />
                {game.near.some((a) => a.goal === "撲擊") && (
                  <strong className="attack">快閃開</strong>
                )}
                {touch ? (
                  <button className="mission" onClick={() => open("旅程")}>
                    {game.config.hints === 2
                      ? instructions(game.story.goal(game))
                      : "旅程"}
                  </button>
                ) : (
                  game.config.hints > 0 && (
                    <div className="mission">
                      V　
                      {game.config.hints === 2 ? game.story.goal(game) : "旅程"}
                    </div>
                  )
                )}
                <div className="clock">
                  {game.clock}　{game.weather}　{game.room?.name ?? "霧港"}
                  {p.noise > 4 ? "　奔跑" : p.low ? "　低姿" : ""}
                  {touch && game.resident && !game.resident.away
                    ? "　警戒 " + Math.floor(game.resident.alert)
                    : ""}
                </div>
                <div className="hud">
                  <Heart />
                  {Math.ceil(p.hp)} <Footprints />
                  {Math.ceil(p.stamina)} <Wheat />
                  {Math.floor(p.hunger)}
                </div>
                {touch ? (
                  !panel && <Controls g={game} paint={repaint} />
                ) : (
                  <>
                    <div className="quick">
                      1–5　{items[game.pack.selected][0]} ×{" "}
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
      {(panel || game?.end) && (
        <aside>
          <article key={panel}>
            {touch && !game?.end && (
              <button
                className="close"
                aria-label="關閉"
                onClick={() => open()}
              >
                ×
              </button>
            )}
            <h2>{game?.end || panel}</h2>
            {game?.end === "天亮以前" && (
              <p>
                你拔掉港口最後一支傳聲器。仿聲實驗的電流停了，巷口終於只剩下真正的叫聲。
              </p>
            )}
            {game?.end && (
              <p>
                生存 {Math.floor(game.time)} 秒　探索 {game.zones.size} 里　住宅{" "}
                {game.blocks.filter((b) => b.visited && b.house).length} 戶
                <br />
                餵食 {game.fed.size}　信任{" "}
                {game.pets.filter((a) => a.trust >= 55).length}　發現異常{" "}
                {game.discovered.size}
                <br />
                安置{" "}
                {
                  game.story.getAllies(game).filter((a) => a.command === "home")
                    .length
                }
                　擊退 {game.story.kills}　回音 {game.story.records.size} / 3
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
                          config[key] = +e.target.value;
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
                到超市門口點「進門」，再點「購物」。點背包選食物，靠近動物先觀察再餵食。
                <br />
                點上方目標查看旅程。從暫停選單開啟筆記、夥伴和設定。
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
                1–5 選食物　G 餵食　H 撫摸
                <br />J 筆記　P 拍照　M 地圖　Tab 背包
                <br />V 旅程　T 邀請　K 夥伴　L 搜集　X 脈衝
              </p>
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
                <button onClick={begin}>重新開始</button>
                <button onClick={() => play(undefined)}>返回主選單</button>
              </>
            )}
          </article>
        </aside>
      )}
    </main>
  );
}
