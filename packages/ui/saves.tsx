import { ExportJourney } from "./export";
import { CloudControls, type Cloud } from "./cloud";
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
  cloud: Cloud;
  entries: Entry[];
  update: () => void;
  begin: (entry: Entry) => void;
  resume: (entry: Entry) => void;
};
export function Saves({ cloud, entries, update, begin, resume }: Props) {
  const [status, tell] = useState("");
  const [deleting, confirmDelete] = useState<Entry>();
  const guard = (fn: () => void, message = "已更新本機存檔") => {
    try {
      fn();
      tell(message);
    } catch (err) {
      tell(explain(err));
    }
    update();
  };
  return (
    <>
      {cloud ? (
        <>
          <p>
            旅程與備份會同步到雲端。匿名身分只保留在此瀏覽器，換裝置或清除網站資料前請先匯出{" "}
            JSON。
          </p>
          <CloudControls cloud={cloud} />
        </>
      ) : (
        <p>進度只保留在此瀏覽器。清除網站資料前，請先匯出 JSON。</p>
      )}
      <div role="status">{status}</div>
      {entries.map((e) => {
        const a = new Archive(e, undefined, cloud?.committed),
          label = "欄位 " + e.slot;
        const confirming =
          deleting?.slot === e.slot &&
          deleting.raw === e.raw &&
          deleting.backup === e.backup &&
          !e.blocked;
        const replace = () =>
          e.empty ||
          window.confirm("覆蓋" + label + "和備份？原旅程將無法復原。");
        return (
          <section className="save-row" key={e.slot} aria-label={label}>
            <h3>{label}</h3>
            <p>{preview(e)}</p>
            {confirming ? (
              <div
                className="tabs delete-check"
                role="group"
                aria-label={"刪除" + label}
              >
                <p>
                  刪除{label} 的{cloud ? "本機與雲端" : ""}
                  旅程及備份？刪除後無法復原。
                </p>
                <button autoFocus onClick={() => confirmDelete(undefined)}>
                  取消
                </button>
                <button
                  className="danger"
                  onClick={() => {
                    confirmDelete(undefined);
                    guard(
                      () => a.remove(),
                      "已刪除" + label + " 的本機存檔與備份",
                    );
                  }}
                >
                  確認刪除
                </button>
              </div>
            ) : (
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
                  <ExportJourney
                    key={e.file?.savedAt ?? e.previous?.savedAt}
                    archive={a}
                  />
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
                      tell("");
                      confirmDelete(e);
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
            )}
          </section>
        );
      })}
    </>
  );
}
