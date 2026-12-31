import { useEffect, useMemo, useState } from "react";
import type { Entry } from "../simulation/archive";
import { CloudLibrary, type Edit } from "../saves/library";
import { SlotConflict, type Resolution } from "../saves/sync";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = !!(url && key);
type Status = {
  label: string;
  busy?: boolean;
  conflict?: SlotConflict;
  initial?: boolean;
};
const busy: Status = { label: "正在讀取雲端…", busy: true };

function createCloud(report: (state: Status) => void) {
  const library = new CloudLibrary(localStorage);
  let connect:
    ReturnType<typeof import("../saves/supabase").connect> | undefined;
  let running = false;
  let again = false;
  let initial = true;
  let channel: BroadcastChannel | undefined;
  async function run<T>(operation: () => Promise<T>) {
    if (running) throw Error("雲端處理中，請稍後再試");
    running = true;
    try {
      return await (navigator.locks
        ? navigator.locks.request("fog.cloud", operation)
        : operation());
    } finally {
      running = false;
      if (again) {
        again = false;
        void request();
      }
    }
  }
  async function account(register: boolean) {
    connect ??= (await import("../saves/supabase")).connect(url, key);
    return connect(register);
  }
  function showReady() {
    report({
      label: library.hasCopies
        ? "仍有本機紀錄待處理"
        : library.hasLocal
          ? "雲端未同步，連線後會完成刪除"
          : library.hasSaves
            ? "雲端已同步"
            : "手動存檔至雲端",
    });
  }
  async function request(choice?: Resolution) {
    if (running) {
      again = true;
      return;
    }
    await run(async () => {
      report({ ...busy, initial });
      try {
        if (!navigator.onLine) throw Error("離線");
        const remote = await account(library.hasLocal);
        if (remote) await library.refresh(remote, choice);
        showReady();
      } catch (error) {
        report(
          error instanceof SlotConflict
            ? { label: error.message, conflict: error }
            : {
                label: library.hasLocal
                  ? "雲端未同步，已保留本機紀錄"
                  : "無法讀取雲端，請重試",
              },
        );
      } finally {
        initial = false;
      }
    });
  }
  async function change(entry: Entry, edit: Edit) {
    return run(async () => {
      report({ label: "雲端處理中…", busy: true });
      try {
        const remote = navigator.onLine ? await account(true) : null;
        const result = await library.change(entry, edit, remote);
        if (remote) {
          showReady();
          channel?.postMessage(entry.slot);
        } else report({ label: "雲端未同步，連線後會完成刪除" });
        return result;
      } catch (error) {
        const message =
          error instanceof SlotConflict
            ? "雲端版本已變更，請匯出進度後重新讀取"
            : !navigator.onLine
              ? "離線中，請連線後重新存檔"
              : "雲端操作失敗，請重試或匯出旅程";
        report({ label: message });
        throw Error(message);
      }
    });
  }
  function listen() {
    const refresh = () => void request();
    refresh();
    window.addEventListener("online", refresh);
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel("fog-saves");
      channel.onmessage = refresh;
    }
    return () => {
      channel?.close();
      window.removeEventListener("online", refresh);
    };
  }
  return { library, request, change, listen };
}

export function useCloud(blocked: boolean) {
  const [status, report] = useState<Status>({ ...busy, initial: true });
  const [cloud] = useState(() =>
    configured && !blocked ? createCloud(report) : undefined,
  );
  useEffect(() => cloud?.listen(), [cloud]);
  return useMemo(
    () => cloud && { ...cloud, ...status, entries: cloud.library.list() },
    [cloud, status],
  );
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
          重新讀取雲端
        </button>
      </div>
      {cloud.library.hasCopies && (
        <button disabled={cloud.busy} onClick={() => cloud.request()}>
          上傳舊存檔並釋放空間
        </button>
      )}
      {cloud.library.released > 0 && <p>舊存檔已驗證，已清除本機副本。</p>}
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
