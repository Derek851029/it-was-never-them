import {
  Archive,
  keyOf,
  readSlot,
  slots,
  type Entry,
  type Slot,
  type Store,
} from "../simulation/archive";
import {
  markKey,
  queueChange,
  readMark,
  synchronize,
  syncSlot,
  type Remote,
  type Resolution,
} from "./sync";

class Memory implements Store {
  constructor(private data = new Map<string, string>()) {}
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  copy() {
    return new Memory(new Map(this.data));
  }
}

export type Edit = (draft: Archive) => void;

// A cloud slot is kept in memory for the life of the page. The only payloads
// on disk belong to the previous release. Never write them back on download.
export class CloudLibrary {
  private cache = new Memory();
  private legacy = new Map<
    Slot,
    { raw: string | null; backup: string | null; mark: string | null }
  >();
  released = 0;
  constructor(private disk: Store) {
    for (const slot of slots) {
      const key = keyOf(slot);
      const raw = disk.getItem(key),
        backup = disk.getItem(key + ".backup");
      const mark = disk.getItem(markKey(slot));
      if (raw === null && backup === null && !mark) continue;
      this.legacy.set(slot, { raw, backup, mark });
      if (raw !== null) this.cache.setItem(key, raw);
      if (backup !== null) this.cache.setItem(key + ".backup", backup);
      if (mark) {
        let old;
        try {
          old = readMark(disk, slot);
          if (!old || typeof old !== "object") continue;
        } catch {
          // Reconcile using the actual files when an old marker is corrupt.
          continue;
        }
        // Even a previously acknowledged local copy must be compared with
        // the actual cloud data before the device copy can be reclaimed.
        if (!old.pending && (raw !== null || backup !== null))
          old.verifyCopy = true;
        this.cache.setItem(markKey(slot), JSON.stringify(old));
      }
    }
  }
  store = () => this.cache;
  list = () => slots.map((slot) => readSlot(slot, this.store));
  get hasSaves() {
    return slots.some((slot) => this.cache.getItem(keyOf(slot)) !== null);
  }
  get hasLocal() {
    return this.legacy.size > 0;
  }
  get hasCopies() {
    return [...this.legacy.values()].some(
      ({ raw, backup }) => raw !== null || backup !== null,
    );
  }

  private checkDisk(slot: Slot) {
    const source = this.legacy.get(slot);
    const key = keyOf(slot);
    if (
      this.disk.getItem(key) !== (source?.raw ?? null) ||
      this.disk.getItem(key + ".backup") !== (source?.backup ?? null) ||
      this.disk.getItem(markKey(slot)) !== (source?.mark ?? null)
    )
      throw Error("另一分頁已變更舊存檔，請重載");
  }

  private release(slot: Slot, verified: boolean) {
    const source = this.legacy.get(slot);
    if (!source) return;
    const key = keyOf(slot);
    if (
      [key, key + ".backup", markKey(slot)].every(
        (k) => this.disk.getItem(k) === null,
      )
    ) {
      this.legacy.delete(slot);
      return;
    }
    this.checkDisk(slot);
    if (source.backup !== null) this.disk.removeItem(key + ".backup");
    if (source.raw !== null) this.disk.removeItem(key);
    if (source.mark !== null) this.disk.removeItem(markKey(slot));
    if (verified)
      this.released += (source.raw?.length ?? 0) + (source.backup?.length ?? 0);
    this.legacy.delete(slot);
  }

  async refresh(remote: Remote, choice?: Resolution) {
    await synchronize(this.cache, remote, choice, (slot) => {
      const source = this.legacy.get(slot);
      if (!source) return;
      const current = readSlot(slot, this.store);
      if (
        choice?.conflict.entry.slot !== slot &&
        (source.raw !== null || source.backup !== null)
      ) {
        if (
          !current.file ||
          (current.backup !== null && !current.previous) ||
          current.raw !== source.raw ||
          current.backup !== source.backup
        )
          throw Error("舊存檔尚未驗證，已保留在裝置上");
      }
      this.release(
        slot,
        current.raw === source.raw && current.backup === source.backup,
      );
    });
  }

  // Commit only after the server has accepted the expected version and the
  // exact pair is readable. Failed uploads leave Continue on the prior save.
  async change(entry: Entry, edit: Edit, remote: Remote | null) {
    const draft = this.cache.copy();
    const a = new Archive(
      entry,
      () => draft,
      (e) => queueChange(draft, e),
    );
    edit(a);
    const slot = entry.slot;
    this.checkDisk(slot);
    if (readMark(this.cache, slot).verifyCopy)
      throw Error("請先在存檔管理確認舊存檔版本");
    if (!remote) {
      if (!a.entry.empty) throw Error("離線中，請連線後重新存檔");
      const marker = draft.getItem(markKey(slot))!;
      this.disk.setItem(markKey(slot), marker);
      const key = keyOf(slot);
      this.disk.removeItem(key + ".backup");
      this.disk.removeItem(key);
      this.legacy.set(slot, { raw: null, backup: null, mark: marker });
    } else {
      const versions = await remote.versions();
      await syncSlot(draft, remote, slot, versions.get(slot) ?? null);
      this.release(slot, false);
    }
    this.cache = draft;
    return a.entry;
  }
}
