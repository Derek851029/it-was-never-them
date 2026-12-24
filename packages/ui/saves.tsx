import { useEffect, useState } from "react";
import type { Game } from "../simulation";
import { restore } from "../simulation/snapshot";
import {
  Archive,
  explain,
  keyOf,
  maxFile,
  readSlot,
  slots,
  type Entry,
} from "../simulation/archive";
import { names } from "../simulation/story";

export const list = () => slots.map((slot) => readSlot(slot));
export function preview(entry: Entry) {
  const f = entry.file;
  if (!f)
    return entry.blocked
      ? "無法讀取本機儲存"
      : entry.empty
        ? "尚無旅程"
        : "檔案損毀或版本不相容";
  const g = restore(f.state);
  return (
    (g.trip.chapter ? g.trip.title : "短篇 · " + names[g.story.phase(g)]) +
    (g.trip.endings.length ? " · 結局 " + g.trip.endings.length + "/3" : "") +
    "　日 " +
    g.date +
    " · " +
    g.clock +
    "　" +
    Math.floor(g.trip.duration(g) / 60) +
    " 分　" +
    new Date(f.savedAt).toLocaleString("zh-TW", {
      dateStyle: "short",
      timeStyle: "short",
    })
  );
}
export function download(archive: Archive, g?: Game) {
  try {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([archive.export(g)], { type: "application/json" }),
    );
    a.href = url;
    a.download = "霧港-" + archive.entry.slot + "-" + Date.now() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    window.alert(explain(err));
  }
}
export function useSaving(
  game: Game | undefined,
  archive: Archive | undefined,
  paint: () => void,
) {
  const finished = !!game?.end;
  useEffect(() => {
    if (!game || !archive || finished) return;
    const save = () => {
      archive.save(game);
      paint();
    };
    game.onCheckpoint = save;
    const hide = () => {
      if (document.hidden) save();
    };
    const sync = (e: StorageEvent) => {
      if (
        (!e.key || e.key.startsWith(keyOf(archive.entry.slot))) &&
        archive.changed()
      )
        paint();
    };
    const timer = window.setInterval(() => {
      const before = archive.entry,
        status = archive.status;
      archive.poll(game);
      if (before !== archive.entry || status !== archive.status) paint();
    }, 1000);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", save);
    window.addEventListener("storage", sync);
    return () => {
      clearInterval(timer);
      game.onCheckpoint = undefined;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("storage", sync);
    };
  }, [game, archive, finished, paint]);
}
type Props = {
  entries: Entry[];
  update: () => void;
  begin: (entry: Entry) => void;
  resume: (entry: Entry) => void;
};
export function Saves({ entries, update, begin, resume }: Props) {
  const [status, tell] = useState("");
  const guard = (fn: () => void) => {
    try {
      fn();
      update();
      tell("已更新本機存檔");
    } catch (err) {
      tell(explain(err));
    }
  };
  return (
    <>
      <p>進度只保留在此瀏覽器。清除網站資料前，請先匯出 JSON。</p>
      <div role="status">{status}</div>
      {entries.map((e) => {
        const a = new Archive(e),
          label = "欄位 " + e.slot;
        const replace = () =>
          e.empty ||
          window.confirm("覆蓋" + label + "和備份？原旅程將無法復原。");
        return (
          <section className="save-row" key={e.slot} aria-label={label}>
            <h3>{label}</h3>
            <p>{preview(e)}</p>
            <div className="tabs">
              {e.file && <button onClick={() => resume(e)}>繼續</button>}
              <button
                onClick={() => {
                  if (replace()) begin(e);
                }}
                disabled={e.blocked}
              >
                新旅程
              </button>
              {(e.file || e.previous) && (
                <button onClick={() => download(a)}>匯出</button>
              )}
              {e.previous && (
                <button
                  onClick={() => {
                    if (!e.file || confirm("以備份替換目前進度？"))
                      guard(() => a.recover());
                  }}
                >
                  復原備份
                </button>
              )}
              {!e.empty && !e.blocked && (
                <button
                  onClick={() => {
                    if (confirm("刪除" + label + "與備份？"))
                      guard(() => a.remove());
                  }}
                >
                  刪除
                </button>
              )}
              <label className="import">
                匯入
                <input
                  type="file"
                  disabled={e.blocked}
                  accept="application/json,.json"
                  onChange={async (event) => {
                    const input = event.currentTarget,
                      file = input.files?.[0];
                    input.value = "";
                    if (!file) return;
                    if (file.size > maxFile * 3) return tell("檔案過大");
                    try {
                      const raw = await file.text();
                      if (replace()) guard(() => a.import(raw));
                    } catch (err) {
                      tell(explain(err));
                    }
                  }}
                />
              </label>
            </div>
          </section>
        );
      })}
    </>
  );
}
