import { useEffect, useRef, useState } from "react";
import { touch } from "../shared/device";
import type { Game } from "../simulation";
import { explain, type Archive } from "../simulation/archive";

type Backup = { json: string; name: string; url?: string };

export function ExportJourney({
  archive,
  game,
}: {
  archive: Archive;
  game?: Game;
}) {
  const [backup, setBackup] = useState<Backup>();
  const [message, tell] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  // Keep the URL usable for a second manual tap, including after a cancelled share.
  useEffect(
    () => () => {
      if (backup?.url) URL.revokeObjectURL(backup.url);
    },
    [backup],
  );

  async function start() {
    setShow(false);
    setBackup(undefined);
    let json: string;
    try {
      json = archive.export(game);
    } catch (error) {
      tell("無法產生存檔：" + explain(error));
      return;
    }
    const name = "霧港-" + archive.entry.slot + "-" + Date.now() + ".json";
    const data: Backup = { json, name };
    let file: File;
    try {
      file = new File([json], name, { type: "application/json" });
      data.url = URL.createObjectURL(file);
    } catch {
      setBackup(data);
      tell("無法建立檔案，請複製 JSON 備份。");
      return;
    }
    setBackup(data);
    try {
      // Call share in the original tap, before any await loses user activation.
      if (touch && navigator.share && navigator.canShare?.({ files: [file] })) {
        setBusy(true);
        tell("請在分享選單選擇「儲存到檔案」。");
        await navigator.share({ files: [file] });
        tell("分享選單已關閉，請確認檔案已儲存。");
        return;
      }
      const a = link.current!;
      a.href = data.url;
      a.download = name;
      a.click();
      tell("已請求下載。沒有反應？請點下方連結或複製 JSON。");
    } catch (error) {
      tell(
        error instanceof Error && error.name === "AbortError"
          ? "已取消分享，可重新匯出。"
          : "無法自動匯出，請手動下載或複製 JSON。",
      );
    } finally {
      setBusy(false);
    }
  }
  async function copy(json: string) {
    try {
      await navigator.clipboard.writeText(json);
      tell("已複製完整 JSON，請貼到純文字檔並以 .json 儲存。");
    } catch {
      setShow(true);
      tell("請長按下方文字，選擇全選並複製。");
    }
  }
  return (
    <>
      <button disabled={busy} onClick={start}>
        {game ? "匯出旅程" : "匯出"}
      </button>
      <div className="export-options" hidden={!message}>
        <div aria-live="polite">{message}</div>
        <a
          ref={link}
          hidden={!backup?.url}
          href={backup?.url}
          download={backup?.name}
        >
          手動下載 JSON
        </a>
        {backup && (
          <>
            <button onClick={() => copy(backup.json)}>複製 JSON</button>
            <button aria-expanded={show} onClick={() => setShow(!show)}>
              {show ? "收起" : "顯示"} JSON
            </button>
            {show && (
              <textarea
                ref={text}
                aria-label="旅程 JSON"
                readOnly
                spellCheck={false}
                value={backup.json}
                onFocus={() => text.current?.select()}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
