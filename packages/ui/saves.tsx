import type { Prompt } from "./confirm";
import type { Edit } from "../saves/library";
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
  manual: boolean,
) {
  const finished = !!game?.end;
  useEffect(() => {
    if (!game || !archive || finished) return;
    if (manual) {
      game.onCheckpoint = () => {
        archive.remember(game);
        if (archive.status.includes("存檔完成") && archive.unsaved(game))
          archive.status = "";
      };
      return () => {
        game.onCheckpoint = undefined;
      };
    }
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
  }, [game, archive, finished, paint, manual]);
}
type Props = {
  ask: (prompt: Prompt) => void;
  cloud: Cloud;
  entries: Entry[];
  update: () => void;
  begin: (entry: Entry) => void;
  resume: (entry: Entry) => void;
};
export function Saves({ ask, cloud, entries, update, begin, resume }: Props) {
  const [status, tell] = useState("");
  const [deleting, confirmDelete] = useState<Entry>();
  const guard = async (entry: Entry, edit: Edit, action: string) => {
    try {
      if (cloud) {
        tell("");
        await cloud.change(entry, edit);
        tell(
          !navigator.onLine
            ? "已排程刪除，連線後會完成"
            : action + "欄位 " + entry.slot + " 的雲端存檔",
        );
      } else {
        edit(new Archive(entry));
        tell(action + "欄位 " + entry.slot + " 的本機存檔");
      }
    } catch (err) {
      tell(explain(err));
    }
    if (!cloud) update();
  };
  return (
    <>
      {cloud ? (
        <>
          <p>
            舊存檔上傳並驗證後會釋放本機空間。遊玩時請在暫停頁手動存檔，離開不會自動儲存。換裝置或清除網站資料前請先匯出
            JSON。
          </p>
          <CloudControls cloud={cloud} />
        </>
      ) : (
        <p>進度只保留在此瀏覽器。清除網站資料前，請先匯出 JSON。</p>
      )}
      <div role="status">{status}</div>
      {entries.map((e) => {
        const a = new Archive(e, cloud?.library.store),
          label = "欄位 " + e.slot;
        const confirming =
          deleting?.slot === e.slot &&
          deleting.raw === e.raw &&
          deleting.backup === e.backup &&
          !e.blocked;
        const replace = (proceed: () => void, newGame = false) => {
          if (e.empty) proceed();
          else
            ask({
              question:
                cloud && newGame
                  ? "下次手動存檔時會取代" + label + " 的雲端旅程與備份。"
                  : "確定覆蓋" + label + " 的旅程與備份？",
              action: newGame ? "確認新旅程" : "確認匯入",
              proceed,
            });
        };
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
                  disabled={cloud?.busy}
                  onClick={() => {
                    confirmDelete(undefined);
                    void guard(e, (draft) => draft.remove(), "已刪除");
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
                    replace(() => begin(e), true);
                  }}
                  disabled={e.blocked || cloud?.busy}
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
                    disabled={cloud?.busy}
                    onClick={() => {
                      const proceed = () =>
                        void guard(e, (draft) => draft.recover(), "已復原");
                      if (!e.file) proceed();
                      else
                        ask({
                          question: "以備份替換目前進度？",
                          action: "確認復原",
                          proceed,
                        });
                    }}
                  >
                    復原備份
                  </button>
                )}
                {!e.empty && !e.blocked && (
                  <button
                    disabled={cloud?.busy}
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
                    disabled={e.blocked || cloud?.busy}
                    accept="application/json,.json"
                    onChange={async (event) => {
                      const input = event.currentTarget,
                        file = input.files?.[0];
                      input.value = "";
                      if (!file) return;
                      if (file.size > maxFile * 3) return tell("檔案過大");
                      try {
                        const raw = await file.text();
                        replace(
                          () =>
                            void guard(
                              e,
                              (draft) => draft.import(raw),
                              "已匯入",
                            ),
                        );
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
