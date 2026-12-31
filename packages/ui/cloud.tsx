import { useEffect, useState } from "react";
import type { Entry } from "../simulation/archive";
import {
  needsAccount,
  queueChange,
  SlotConflict,
  synchronize,
  type Resolution,
} from "../saves/sync";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const configured = !!(url && key);
type Status = { label: string; busy?: boolean; conflict?: SlotConflict };
const busy: Status = { label: "雲端同步中…", busy: true };
const failed: Status = { label: "雲端未同步，請重試" };

function createSync(report: (state: Status) => void, refresh: () => void) {
  let connect:
    ReturnType<typeof import("../saves/supabase").connect> | undefined;
  let running = false;
  let again = false;

  // Coalesce checkpoints during a request. Read the newest local data inside
  // the lock, never from a stale React render or an earlier queued snapshot.
  async function request(choice?: Resolution) {
    if (running) {
      again = true;
      return;
    }
    running = true;
    report(busy);
    try {
      if (!navigator.onLine) throw Error("離線");
      const run = async () => {
        connect ??= (await import("../saves/supabase")).connect(url, key);
        const remote = await connect(needsAccount(localStorage));
        if (remote) await synchronize(localStorage, remote, choice);
        report({ label: remote ? "雲端已同步" : "首次存檔時啟用雲端" });
      };
      if (navigator.locks) await navigator.locks.request("fog.cloud", run);
      else await run();
    } catch (error) {
      report(
        error instanceof SlotConflict
          ? { label: error.message, conflict: error }
          : failed,
      );
    } finally {
      running = false;
      refresh();
      if (again) {
        again = false;
        void request();
      }
    }
  }

  function committed(entry: Entry) {
    try {
      queueChange(localStorage, entry);
      void request();
    } catch {
      report(failed);
    }
  }
  return { request, committed };
}

export function useCloud(refresh: () => void, blocked: boolean) {
  const [status, report] = useState<Status>(busy);
  const [sync] = useState(() =>
    configured && !blocked ? createSync(report, refresh) : undefined,
  );
  useEffect(() => {
    if (!sync) return;
    const run = () => void sync.request();
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [sync]);
  return sync && { ...sync, ...status };
}
export type Cloud = ReturnType<typeof useCloud>;

export function CloudControls({ cloud }: { cloud: NonNullable<Cloud> }) {
  const { conflict } = cloud;
  const [choice, choose] = useState<Resolution>();
  return (
    <div className="cloud-save">
      <div className="tabs">
        <span aria-live="polite">{cloud.label}</span>
        <button disabled={cloud.busy} onClick={() => cloud.request()}>
          重新同步
        </button>
      </div>
      {conflict &&
        (choice?.conflict === conflict ? (
          <div className="tabs delete-check">
            <p>
              確定以{choice.keep === "local" ? "本機" : "雲端"}
              為準？另一份旅程與備份將無法復原。
            </p>
            <button autoFocus onClick={() => choose(undefined)}>
              取消
            </button>
            <button
              className="danger"
              onClick={() => {
                choose(undefined);
                void cloud.request(choice);
              }}
            >
              確認套用
            </button>
          </div>
        ) : (
          <div className="tabs">
            <p>
              已停止同步此欄。請先匯出要保留的本機進度，再選擇要採用的版本。
            </p>
            <button onClick={() => choose({ conflict, keep: "local" })}>
              {conflict.entry.empty ? "刪除雲端存檔" : "保留本機"}
            </button>
            <button onClick={() => choose({ conflict, keep: "cloud" })}>
              {conflict.revision ? "保留雲端" : "刪除本機存檔"}
            </button>
          </div>
        ))}
    </div>
  );
}
