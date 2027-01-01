import { useLayoutEffect, useRef, type PointerEvent } from "react";
import {
  Camera,
  Pause,
  Backpack,
  Map as MapIcon,
  Flashlight,
} from "lucide-react";
import { changing } from "../simulation/outbreak";
import { leadFor } from "../simulation/relay";
import { items } from "../content";
import { clamp } from "../shared";
import type { Game } from "../simulation";

import { touch } from "../shared/device";
export { touch };
export function instructions(text: string) {
  if (!touch) return text;
  return text
    .replace(
      "按住 W 走向超市　滑鼠轉向　E 進門",
      "左搖桿走向超市，滑動畫面轉向",
    )
    .replace(/Q 回到地面/g, "點離開回到地面")
    .replace(/K 查看/g, "夥伴查看")
    .replace(/按 P /g, "點相機")
    .replace(/B /g, "調查 · ")
    .replace(/V 旅程/g, "點目標列")
    .replace(/F 開燈/g, "手電筒")
    .replace("M 地圖", "點地圖")
    .replace("E 購物", "點購物")
    .replace(/WASD 移動.*/, "左搖桿移動，滑動畫面轉向")
    .replace(
      "青田里超市買狗飼料 → 找街狗按 R 觀察、G 餵食",
      "青田里超市買飼料，觀察並餵食街狗",
    )
    .replace("按 1 選飼料", "在背包選飼料")
    .replace("按 G 給水", "點「給水」")
    .replace("按 L 搜集", "搜集")
    .replace("按 R 採樣", "採樣")
    .replace("按 X 釋放兩次脈衝", "點兩次脈衝")
    .replace("按 E 整修", "點「管理」整修")
    .replace("再按 R 仔細看看牠的反應", "再點觀察，仔細看看牠的反應")
    .replace("按 E，", "點「管理」，")
    .replace("按 E 切斷", "點「訊號」切斷")
    .replace("用 G 試探", "餵食試探")
    .replace("K 管理", "暫停 → 夥伴")
    .replace(/按 L /g, "點「搜集」")
    .replace("按 V ", "點目標列")
    .replace("V 查看", "點目標列查看")
    .replace("K 夥伴", "暫停 → 夥伴")
    .replace(/Shift 跑步?/g, "推到底奔跑")
    .replace(/\b[RGEQXZTHLC] /g, "")
    .replace(/按 /g, "點");
}
export function Controls({ g, paint }: { g: Game; paint: () => void }) {
  const stick = useRef<number | null>(null),
    knob = useRef<HTMLSpanElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  // Doorways stop movement, but a finger still on the glass can keep
  // turning from the new camera heading. The pump room shares a building ID.
  useLayoutEffect(() => {
    stick.current = null;
    if (knob.current) knob.current.style.transform = "";
  }, [g, g.local, g.trip.book.below]);
  useLayoutEffect(() => {
    function reset() {
      g.resetInput();
      stick.current = null;
      look.current = null;
      if (knob.current) knob.current.style.transform = "";
    }
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    window.addEventListener("pagehide", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", reset);
      window.removeEventListener("pagehide", reset);
      document.removeEventListener("visibilitychange", reset);
      reset();
    };
  }, [g]);
  function release(e: PointerEvent<HTMLDivElement>) {
    if (look.current?.id === e.pointerId) look.current = null;
    if (stick.current !== e.pointerId) return;
    stick.current = null;
    if (knob.current) knob.current.style.transform = "";
    Object.assign(g.stick, { x: 0, z: 0, run: false });
  }
  function startLook(e: PointerEvent<HTMLDivElement>) {
    const layer = surface.current;
    if (!layer) return;
    // Chrome can retarget a touch in a blank gap to a nearby button.
    // Check the actual point before a second finger can trigger an action.
    if (e.target !== layer) {
      if (document.elementFromPoint(e.clientX, e.clientY) !== layer) return;
      e.stopPropagation();
      e.preventDefault();
    }
    if (
      look.current &&
      look.current.id !== e.pointerId &&
      layer.hasPointerCapture(look.current.id)
    )
      return;
    layer.setPointerCapture(e.pointerId);
    look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function steer(e: PointerEvent<HTMLDivElement>) {
    if (stick.current !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      z = r.top + r.height / 2 - e.clientY;
    const len = Math.hypot(x, z),
      radius = r.width * 0.39,
      scale = Math.min(1, radius / (len || 1));
    knob.current!.style.transform = `translate(${x * scale}px,${-z * scale}px)`;
    const strength =
      clamp(
        (len / radius - g.config.deadzone) / (0.82 - g.config.deadzone),
        0,
        1,
      ) / (len || 1);
    Object.assign(g.stick, {
      x: x * strength,
      z: z * strength,
      run: len >= radius * 0.98,
    });
  }
  function act(k: string) {
    if (g.panel || g.end) return;
    if (k === "c") g.stick.low = !g.stick.low;
    else if (k === " ") g.stick.jump = true;
    else g.key(k);
    paint();
  }
  function actionProps(k: string) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        // Secondary fingers do not generate click events while steering.
        if (!e.isPrimary) {
          e.preventDefault();
          act(k);
        }
      },
      onClick: () => act(k),
    };
  }
  function button(k: string, label: string, primary = false) {
    return (
      <button key={k} className={primary ? "primary" : ""} {...actionProps(k)}>
        {label}
      </button>
    );
  }
  const a = g.target,
    b = g.room ?? g.door,
    s = g.stick,
    threat = g.near.some(changing);
  const interact = g.room
    ? b?.store
      ? "購物"
      : b?.kind === "住所"
        ? "管理"
        : b?.kind === "倉庫"
          ? "訊號"
          : "交談"
    : b
      ? b.out
        ? "拜訪"
        : "進門"
      : "交談";
  const sample = g.story.level >= 2 && b && leadFor(b.kind) >= 0;
  const hint =
    g.time < g.notice
      ? instructions(g.message)
      : g.director.active && !threat
        ? g.director.active.text
        : threat
          ? "搖桿推到底奔跑　" + instructions(g.story.weaponHint(g))
          : g.field && g.config.hints === 2
            ? g.field
            : g.tutor
              ? instructions(g.tutor)
              : g.config.hints === 2 &&
                  g.time < 7 &&
                  !g.room &&
                  !g.door &&
                  !g.fed.size &&
                  !g.pack.bag[0] &&
                  !g.target?.visits
                ? "左搖桿走向超市，滑動畫面轉向"
                : a
                  ? g.observation || a.name
                  : b
                    ? b.name + " " + b.sign
                    : g.neighbor
                      ? "附近有街坊"
                      : g.config.hints === 2 && g.time < 10
                        ? "左搖桿走向超市，滑動畫面轉向"
                        : "";
  return (
    <div onPointerDownCapture={startLook}>
      <div
        ref={surface}
        className="swipe"
        onPointerMove={(e) => {
          const l = look.current;
          if (l?.id !== e.pointerId) return;
          const scale =
            (2.8 * g.config.sensitivity) / Math.min(innerWidth, innerHeight);
          g.p.yaw += (e.clientX - l.x) * scale;
          g.p.pitch = clamp(g.p.pitch + (e.clientY - l.y) * scale, -1.45, 1.45);
          l.x = e.clientX;
          l.y = e.clientY;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      />
      <div
        className="stick"
        aria-label="移動搖桿"
        data-running={g.p.noise > 4}
        onPointerDown={(e) => {
          if (
            stick.current !== null &&
            stick.current !== e.pointerId &&
            e.currentTarget.hasPointerCapture(stick.current)
          )
            return;
          e.currentTarget.setPointerCapture(e.pointerId);
          stick.current = e.pointerId;
          steer(e);
        }}
        onPointerMove={steer}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <span ref={knob} />
      </div>
      <div className="toolbar">
        <button aria-label="拍照" onClick={() => act("p")}>
          <Camera />
        </button>
        <button aria-label="地圖" onClick={() => act("m")}>
          <MapIcon />
        </button>
        <button aria-label="暫停" onClick={() => act("escape")}>
          <Pause />
        </button>
      </div>
      <div className="gear">
        <button
          className="flashlight"
          aria-label="手電筒"
          aria-pressed={g.p.lamp}
          aria-description={`電量 ${g.pack.chargePercent}%`}
          {...actionProps("f")}
        >
          <Flashlight />
          {g.pack.chargePercent}%
        </button>
        {button("c", s.low ? "站起" : "蹲下", s.low)}
        {button(" ", "跳躍")}
      </div>
      <button className="quick" onClick={() => act("tab")}>
        <Backpack />
        {items[g.pack.selected][0]} × {g.pack.bag[g.pack.selected]}
      </button>
      <div className="actions">
        {/* The grid fills from the bottom right. A second animal must never move Leave under Observe. */}
        {button("r", sample ? "採樣" : "觀察", !!a && !a.visits)}
        {g.room && button("q", "離開")}
        {/* Keep both shots under the same thumb as pets and doors enter range. */}
        {(threat || g.pack.bag[11] > 0) && button("x", "脈衝", true)}
        {(b || g.neighbor) &&
          (!g.room?.store || g.open) &&
          button("e", interact, true)}
        {a &&
          a.stage !== "Transformed" &&
          a.stage !== "Changing" &&
          button("g", g.pack.feedLabel)}
        {a && !threat && button("h", "撫摸")}
        {g.choices.length > 1 && button("z", "切換")}
        {a && a.trust >= 55 && !a.command && button("t", "邀請")}
        {g.trip.field(g) &&
          button("b", g.trip.book.below ? "泵房" : "調查", true)}
        {g.streets.field(g) && button("n", "委託")}
        {g.story.canLoot(g) && button("l", "搜集")}
      </div>
      {hint && <div className="tip">{hint}</div>}
    </div>
  );
}
