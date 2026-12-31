import {
  Archive,
  keyOf,
  readSlot,
  slots,
  type Entry,
  type Slot,
  type Store,
} from "../simulation/archive";

export type Pair = { payload: string; backup: string | null };
export type Remote = {
  owner: string;
  versions(): Promise<Map<Slot, string>>;
  load(slot: Slot, revision: string): Promise<Pair>;
  write(
    slot: Slot,
    expected: string | null,
    next: (Pair & { revision: string }) | null,
  ): Promise<void>;
};

// Only small synchronization metadata is duplicated locally. A null revision
// means no server row. An absent "flight" means no request is outstanding.
type Mark = {
  owner?: string;
  base: string | null;
  pending?: "save" | "delete";
  flight?: string | null;
  // A previous release kept copies on disk even after successful sync.
  verifyCopy?: boolean;
};
export const markKey = (slot: Slot) => "fog.sync." + slot;
export const needsAccount = (db: Store) =>
  slots.some(
    (slot) =>
      db.getItem(keyOf(slot)) !== null || db.getItem(markKey(slot)) !== null,
  );
export function readMark(db: Store, slot: Slot): Mark {
  const value = db.getItem(markKey(slot));
  return value ? JSON.parse(value) : { base: null };
}
function setMark(db: Store, slot: Slot, mark: Mark) {
  if (!mark.base && !mark.pending) db.removeItem(markKey(slot));
  else db.setItem(markKey(slot), JSON.stringify(mark));
}

// The browser keeps the payload in memory. Only outstanding deletions need
// a durable marker across reloads.
export function queueChange(db: Store, entry: Entry) {
  setMark(db, entry.slot, {
    ...readMark(db, entry.slot),
    pending: entry.empty ? "delete" : "save",
  });
}

export class SlotConflict extends Error {
  constructor(
    public entry: Entry,
    public revision: string | null,
    public owner: string,
  ) {
    super("欄位 " + entry.slot + " 的雲端版本已變更");
  }
}
export type Resolution = { conflict: SlotConflict; keep: "local" | "cloud" };

export async function syncSlot(
  db: Store,
  remote: Remote,
  slot: Slot,
  revision: string | null,
  choice?: Resolution,
) {
  const { owner } = remote;
  const mark = readMark(db, slot);
  if (mark.owner && mark.owner !== owner) throw Error("雲端身分已變更");
  const entry = readSlot(slot, () => db);
  if (entry.blocked) throw Error("無法讀取本機");
  const conflict = () => new SlotConflict(entry, revision, owner);
  const before = db.getItem(markKey(slot));
  const download = async (version: string) => {
    const pair = await remote.load(slot, version);
    if (db.getItem(markKey(slot)) !== before) throw Error("同步時本機已有變更");
    if (
      !choice &&
      (!mark.base || mark.verifyCopy) &&
      !entry.empty &&
      (entry.raw !== pair.payload || entry.backup !== pair.backup)
    )
      throw conflict();
    new Archive(entry, () => db).restorePair(pair.payload, pair.backup);
    setMark(db, slot, { owner, base: version });
  };
  if (choice) {
    const prior = choice.conflict;
    if (
      prior.owner !== owner ||
      prior.revision !== revision ||
      prior.entry.raw !== entry.raw ||
      prior.entry.backup !== entry.backup
    )
      throw conflict();
    if (choice.keep === "cloud") {
      if (revision) return download(revision);
      new Archive(entry, () => db).remove();
      setMark(db, slot, { base: null });
      return;
    }
    mark.base = revision;
    mark.pending = entry.empty ? "delete" : "save";
  }
  // If a request reached Postgres but its response was lost, the client
  // generated revision identifies that commit even after another local edit.
  if (mark.flight === revision) mark.base = revision;

  if (!mark.pending) {
    if (mark.verifyCopy && mark.base && !revision) throw conflict();
    if (
      revision &&
      (mark.verifyCopy ||
        revision !== mark.base ||
        !entry.file ||
        (entry.backup !== null && !entry.previous))
    )
      return download(revision);
    if (mark.base && !revision) {
      // A previously synced row was deleted. Do not upload an old cache.
      new Archive(entry, () => db).remove();
      setMark(db, slot, { base: null });
      return;
    }
    if (revision || entry.empty) return;
    // Valid saves from the local-only version are uploaded on first use.
    mark.pending = "save";
  }

  if (mark.pending === "delete" && !revision) {
    setMark(db, slot, { base: null });
    return;
  }
  if (mark.base !== revision) throw conflict();
  if (mark.pending === "save" && (!entry.file || !entry.raw))
    throw Error("本機存檔損毀");
  if (mark.pending === "delete" && !entry.empty)
    throw Error("刪除後已有新存檔");

  const next = entry.raw
    ? {
        revision: crypto.randomUUID(),
        payload: entry.raw,
        backup: entry.previous ? entry.backup : null,
      }
    : null;
  const flight = next?.revision ?? null;
  setMark(db, slot, { owner, base: revision, flight, pending: mark.pending });
  await remote.write(slot, revision, next);
  if (next) {
    const confirmed = await remote.load(slot, next.revision);
    if (confirmed.payload !== next.payload || confirmed.backup !== next.backup)
      throw Error("雲端讀回與原檔不符");
  }

  const latest = readMark(db, slot);
  if (latest.flight !== flight) return;
  const key = keyOf(slot);
  const unchanged =
    db.getItem(key) === entry.raw &&
    db.getItem(key + ".backup") === entry.backup;
  setMark(db, slot, {
    owner,
    base: flight,
    pending: unchanged ? undefined : latest.pending,
  });
}

// An invalid slot must not block an unrelated upload or deletion.
export async function synchronize(
  db: Store,
  remote: Remote,
  choice?: Resolution,
  confirmed?: (slot: Slot) => void,
) {
  const versions = await remote.versions();
  const errors: unknown[] = [];
  for (const slot of slots) {
    try {
      await syncSlot(
        db,
        remote,
        slot,
        versions.get(slot) ?? null,
        choice?.conflict.entry.slot === slot ? choice : undefined,
      );
      confirmed?.(slot);
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length) throw errors[0];
}
