import { z } from "zod";
import type { Game } from "./index";
import { snapshot, restore, type Snapshot } from "./snapshot";

export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export const slots = [1, 2, 3] as const;
export type Slot = (typeof slots)[number];
export const keyOf = (slot: Slot) => "fog.trip." + slot;
export const maxFile = 3_000_000;
type FileData = {
  version: 2;
  savedAt: number;
  state: Snapshot;
  checkpoint: Snapshot | null;
};
const header = z.object({
  version: z.int(),
  savedAt: z.int().nonnegative().max(8640000000000000),
});
function encode(file: FileData) {
  // Photographs are immutable. Shared images occur only once per file.
  const index = new Map(file.state.photos.map((p, i) => [p.image, i]));
  const safe = file.checkpoint;
  const raw = JSON.stringify(
    !safe
      ? file
      : {
          ...file,
          checkpoint: {
            ...safe,
            photos: safe.photos.map((p) => ({
              ...p,
              image: index.get(p.image) ?? p.image,
            })),
          },
        },
  );
  if (raw.length > maxFile) throw new Error("存檔過大");
  return raw;
}
export function decode(raw: string): FileData {
  if (raw.length > maxFile) throw new Error("存檔過大");
  const file = JSON.parse(raw);
  const { version, savedAt } = header.parse(file);
  if (version !== 1 && version !== 2) throw new Error("版本不相容");
  // v1 exported a single snapshot as 'world', with no separate safe point.
  const g = restore(version === 1 ? file.world : file.state);
  if (version === 2 && file.checkpoint != null) {
    const photos = z
      .array(
        z.looseObject({ image: z.union([z.string(), z.int().min(0).max(15)]) }),
      )
      .max(16)
      .parse(file.checkpoint.photos);
    file.checkpoint.photos = photos.map((p) => ({
      ...p,
      image: typeof p.image === "number" ? g.photos[p.image]?.image : p.image,
    }));
  }
  const safe =
    version === 2 && file.checkpoint != null ? restore(file.checkpoint) : null;
  if (safe && (!safe.safe || safe.seed !== g.seed || safe.tick > g.tick))
    throw new Error("檢查點無效");
  return {
    version: 2,
    savedAt,
    state: snapshot(g),
    checkpoint: safe ? snapshot(safe) : null,
  };
}
function tryRead(raw: string | null) {
  if (raw !== null)
    try {
      return decode(raw);
    } catch {
      return undefined;
    }
}
export function readSlot(slot: Slot, store: () => Store = () => localStorage) {
  const key = keyOf(slot);
  try {
    const raw = store().getItem(key),
      backup = store().getItem(key + ".backup");
    const file = tryRead(raw),
      previous = tryRead(backup);
    return {
      slot,
      raw,
      backup,
      file,
      previous,
      blocked: false,
      empty: raw === null && backup === null,
    };
  } catch {
    return {
      slot,
      raw: null,
      backup: null,
      file: undefined,
      previous: undefined,
      blocked: true,
      empty: false,
    };
  }
}
export type Entry = ReturnType<typeof readSlot>;
const conflict = "另一分頁已更新此欄。已停止寫入，請匯出進度或重新載入。";
export function explain(error: unknown) {
  if (error instanceof Error && error.name === "QuotaExceededError")
    return "裝置空間不足。原存檔仍在，請匯出旅程。";
  if (error instanceof Error && error.name === "SecurityError")
    return "瀏覽器禁止本機儲存，請匯出旅程。";
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return "存檔損毀或格式不符。";
  return error instanceof Error ? error.message : "寫入失敗，請匯出旅程。";
}

// Keep one atomic primary with its last safe point and a separately readable
// prior generation. Never rotate an invalid primary over a usable backup.
export class Archive {
  private key;
  private lastSafe?: Snapshot;
  private milestone = "";
  private next = 0;
  private newJourney = false;
  status = "";
  constructor(
    public entry: Entry,
    private storage: () => Store = () => localStorage,
    private committed?: (entry: Entry) => void,
  ) {
    this.key = keyOf(entry.slot);
    const f = entry.file;
    if (f)
      this.lastSafe =
        f.checkpoint ?? (restore(f.state).safe ? f.state : undefined);
  }
  private check() {
    const db = this.storage();
    if (
      db.getItem(this.key) !== this.entry.raw ||
      db.getItem(this.key + ".backup") !== this.entry.backup
    )
      throw Error(conflict);
    return db;
  }
  changed() {
    try {
      this.check();
      return false;
    } catch (err) {
      this.status = explain(err);
      return true;
    }
  }
  remove() {
    const db = this.check();
    db.removeItem(this.key + ".backup");
    db.removeItem(this.key);
    const after = readSlot(this.entry.slot, this.storage);
    if (!after.empty) throw Error("刪除未完成，請重新檢查此欄位。");
    this.entry = after;
    this.lastSafe = undefined;
    this.committed?.(after);
  }
  // Cloud downloads are already a pair. Import would discard the previous
  // generation and change savedAt, which also changes the Continue target.
  restorePair(raw: string, backup: string | null) {
    const file = decode(raw);
    const previous = backup === null ? undefined : decode(backup);
    const db = this.check();
    const key = this.key + ".backup";
    const setBackup = (value: string | null) =>
      value === null ? db.removeItem(key) : db.setItem(key, value);
    setBackup(backup);
    try {
      db.setItem(this.key, raw);
    } catch (error) {
      setBackup(this.entry.backup);
      throw error;
    }
    this.entry = { ...this.entry, raw, backup, file, previous, empty: false };
    this.lastSafe =
      file.checkpoint ?? (restore(file.state).safe ? file.state : undefined);
  }
  private write(file: FileData, replace = false, auto = false) {
    const prior = this.entry;
    // Blur, visibilitychange and pagehide may describe the exact same
    // world. Menus can also change items or notes without advancing a tick.
    // Compare the complete payload (including the checkpoint) on a tie.
    const duplicate =
      !replace &&
      prior.file?.state.tick === file.state.tick &&
      encode({ ...file, savedAt: prior.file.savedAt }) === prior.raw;
    if (auto && duplicate) {
      this.check(); // A competing tab still invalidates the writer.
      return;
    }
    const raw = encode(file);
    const db = this.check();
    if (
      !duplicate &&
      prior.file &&
      prior.raw !== null &&
      !replace &&
      prior.backup !== prior.raw
    ) {
      db.setItem(this.key + ".backup", prior.raw);
      this.entry = { ...prior, backup: prior.raw, previous: prior.file };
    }
    if (db.getItem(this.key) !== prior.raw) throw Error(conflict);
    db.setItem(this.key, raw);
    this.entry = { ...this.entry, raw, file, empty: false, blocked: false };
    if (replace) {
      // An explicit replacement must never restore an unrelated world.
      db.removeItem(this.key + ".backup");
      this.entry = { ...this.entry, backup: null, previous: undefined };
    }
    this.committed?.(this.entry);
  }
  import(raw: string) {
    const file = decode(raw);
    this.write({ ...file, savedAt: Date.now() }, true);
    this.lastSafe =
      file.checkpoint ?? (restore(file.state).safe ? file.state : undefined);
  }
  recover() {
    const file = this.entry.previous;
    if (!file) throw Error("沒有可復原的備份");
    this.write(file);
    this.lastSafe =
      file.checkpoint ?? (restore(file.state).safe ? file.state : undefined);
  }
  get checkpoint() {
    return this.lastSafe && restore(this.lastSafe);
  }
  retry() {
    const game = this.checkpoint;
    if (game) Object.assign(game.p, { hp: 100, hunger: 0 });
    return game;
  }
  get canRetry() {
    return !!this.lastSafe;
  }
  // Checkpoints in a manual-only session are for retry, never persistence.
  remember(g: Game, fresh = false) {
    if (fresh) {
      this.newJourney = true;
      this.lastSafe = undefined;
    }
    if (g.safe && !g.end) this.lastSafe = snapshot(g);
  }
  unsaved(g: Game) {
    if (g.end === "迷失霧港") return false;
    const prior = this.entry.file;
    if (this.newJourney || !prior || g.tick !== prior.state.tick) return true;
    try {
      return (
        encode({ ...this.capture(g), savedAt: prior.savedAt }) !==
        this.entry.raw
      );
    } catch {
      return true;
    }
  }
  prepare(g: Game) {
    if (g.end === "迷失霧港" || (!g.safe && !g.end))
      throw Error("附近不安全，暫時無法手動存檔");
    const file = this.capture(g);
    restore(file.state);
    const replace = this.newJourney;
    return (draft: Archive) => draft.write(file, replace);
  }
  accepted(entry: Entry) {
    this.entry = entry;
    this.newJourney = false;
    if (entry.file)
      this.lastSafe =
        entry.file.checkpoint ??
        (restore(entry.file.state).safe ? entry.file.state : undefined);
    this.status = "手動存檔完成 · 雲端欄位 " + entry.slot;
  }
  private capture(g: Game): FileData {
    const state = snapshot(g);
    return {
      version: 2,
      savedAt: Date.now(),
      state,
      checkpoint: g.safe ? null : (this.lastSafe ?? null),
    };
  }
  export(g?: Game) {
    const file = g ? this.capture(g) : (this.entry.file ?? this.entry.previous);
    if (!file) throw Error("沒有可用的存檔");
    return encode(file);
  }
  private progress(g: Game) {
    const s = g.story;
    return [
      s.phase(g),
      g.trip.book.log.length,
      g.conversations[0]?.time,
      g.conversations[0]?.speaker,
      g.conversations.length,
      g.trip.book.draft.join(","),
      g.refuge.state.delivery,
      g.refuge.signature,
      g.refuge.state.crisis,
      g.trails.length,
      s.level,
      s.records.size,
      s.kills,
      s.relay.traced,
      g.fed.size,
      g.discovered.size,
      s.sheltered(g).length,
    ].join("/");
  }
  poll(g: Game) {
    if (
      !g.end &&
      (g.trip.duration(g) >= this.next || this.progress(g) !== this.milestone)
    )
      this.save(g);
  }
  save(g: Game, kind: "manual" | "auto" | "new" = "auto") {
    if (g.end) return false;
    if (kind === "manual" && !g.safe) {
      this.status = "附近不安全，暫時無法手動存檔";
      return false;
    }
    this.next = g.trip.duration(g) + 45;
    this.milestone = this.progress(g);
    if (kind === "new") this.lastSafe = undefined;
    try {
      const f = this.capture(g);
      // Check cross-entity constraints before replacing a known-good file.
      restore(f.state);
      if (g.safe) this.lastSafe = f.state;
      this.write(f, kind === "new", kind === "auto");
      this.status =
        (kind === "manual" ? "手動" : "自動") +
        "存檔完成 · 欄位 " +
        this.entry.slot;
      return true;
    } catch (err) {
      this.status = explain(err);
      return false;
    }
  }
}
