import { useState, useRef } from "react";
import { zones } from "../world";
import { Game } from "../simulation";
import { clamp } from "../shared";
export function MapView({ g }: { g: Game }) {
  const p = g.room?.door ?? g.p;
  const [zoom, set] = useState(1);
  const [side, toggle] = useState(false);
  const pins = new Set(
    side
      ? g.streets.next(g).map((t) => t.b.id)
      : g.trip.pending(g).map((t) => t.building.id),
  );
  if (!side && g.trip.chapter === 2 && g.trip.book.decision)
    pins.add(g.pets[1].home);
  if (!side && g.trip.chapter === 5) pins.add(g.trip.address(g, "倉庫").id);
  const view = useRef<HTMLDivElement>(null);
  const recenter = () => {
    const el = view.current;
    if (el)
      el.scrollTo(
        (0.5 + p.x / 100) * el.scrollWidth - el.clientWidth / 2,
        (0.5 - p.z / 100) * el.scrollHeight - el.clientHeight / 2,
      );
  };
  function change(delta: number) {
    set(clamp(zoom + delta, 1, 3));
    requestAnimationFrame(recenter);
  }
  return (
    <>
      <div className="tabs">
        <button
          aria-label="縮小"
          onClick={() => change(-0.5)}
          disabled={zoom <= 1}
        >
          −
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          aria-label="放大"
          onClick={() => change(0.5)}
          disabled={zoom >= 3}
        >
          ＋
        </button>
        <button onClick={recenter}>我的位置</button>
      </div>
      <div className="map-legend">
        <span>
          足跡　{g.blocks.filter((b) => b.visited).length} / {g.blocks.length}
        </span>
        {!!g.trip.chapter && (
          <button aria-pressed={side} onClick={() => toggle(!side)}>
            {side ? "街坊委託" : "主線地點"} · 切換
          </button>
        )}
      </div>
      <div
        className="chart"
        ref={view}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") {
            e.currentTarget.setPointerCapture(e.pointerId);
            e.preventDefault();
          }
        }}
        onPointerMove={(e) => {
          if (
            e.pointerType === "mouse" &&
            e.currentTarget.hasPointerCapture(e.pointerId)
          )
            e.currentTarget.scrollBy(-e.movementX, -e.movementY);
        }}
      >
        <div className="map" style={{ width: zoom * 100 + "%" }}>
          {g.blocks.map((b) => (
            <div
              key={b.id}
              data-pin={pins.has(b.id) ? "yes" : undefined}
              className={b.visited ? "visited" : b.seen ? "seen" : ""}
              title={
                pins.has(b.id) || b.seen || b.visited || !b.house
                  ? b.name
                  : "未探查"
              }
              style={{ left: 50 + b.x + "%", top: 50 - b.z + "%" }}
            >
              {b.visited ? "●" : ""}
              {b.house
                ? pins.has(b.id) || b.visited || b.seen
                  ? (b.id % 8) + 1
                  : "·"
                : b.kind}
            </div>
          ))}
          <b
            aria-label="玩家方位"
            style={{
              left: 50 + p.x + "%",
              top: 50 - p.z + "%",
              transform: "translate(-50%,-50%) rotate(" + g.p.yaw + "rad)",
            }}
          >
            ▲
          </b>
        </div>
      </div>
      <p>
        北 ↑　▲ 所在位置　● 已拜訪　· 未探查　金框為調查地點
        <br />
        西北 海棠里　東北 青田里
        <br />
        西南 松川里　東南 南港里
      </p>
      <div className="districts">
        {zones.map((zone, q) => (
          <span key={zone}>
            {zone}　{g.blocks.filter((b) => b.q === q && b.visited).length}/8　
            {g.streets.danger(g, q)}
          </span>
        ))}
      </div>
    </>
  );
}
