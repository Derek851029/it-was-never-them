import { expect, test } from "vitest";
import { CloudLibrary } from "../packages/saves/library";
import { Game } from "../packages/simulation";
import {
  Archive,
  keyOf,
  readSlot,
  type Slot,
} from "../packages/simulation/archive";
import {
  needsAccount,
  queueChange,
  SlotConflict,
  synchronize,
  type Pair,
  type Remote,
} from "../packages/saves/sync";

function fixture() {
  const files = new Map<string, string>();
  const db = {
    getItem: (k: string) => files.get(k) ?? null,
    setItem: (k: string, v: string) => {
      files.set(k, v);
    },
    removeItem: (k: string) => {
      files.delete(k);
    },
  };
  const rows = new Map<Slot, Pair & { revision: string }>();
  const remote: Remote = {
    owner: "player",
    async versions() {
      return new Map([...rows].map(([slot, row]) => [slot, row.revision]));
    },
    async load(slot, revision) {
      const row = rows.get(slot);
      if (!row || row.revision !== revision) throw Error("missing revision");
      return row;
    },
    async write(slot, expected, next) {
      if ((rows.get(slot)?.revision ?? null) !== expected)
        throw Error("changed revision");
      if (next) rows.set(slot, next);
      else rows.delete(slot);
    },
  };
  const open = (slot: Slot = 1) =>
    new Archive(
      readSlot(slot, () => db),
      () => db,
      (entry) => queueChange(db, entry),
    );
  return { db, rows, remote, open, sync: () => synchronize(db, remote) };
}

test("local-only migration and cloud hydration preserve the exact pair and safe point", async () => {
  const { db, open, rows, sync } = fixture();
  expect(needsAccount(db)).toBe(false);
  const legacy = new Archive(
    readSlot(1, () => db),
    () => db,
  );
  const game = new Game(77);
  game.p.hp = 62;
  expect(legacy.save(game)).toBe(true);
  game.wound = 10;
  game.p.hp = 21;
  expect(legacy.save(game)).toBe(true);
  expect(needsAccount(db)).toBe(true);
  await sync();
  const { raw, backup } = legacy.entry;
  expect(rows.get(1)).toMatchObject({ payload: raw, backup });
  db.removeItem(keyOf(1));
  db.removeItem(keyOf(1) + ".backup");
  await sync();
  expect(open().entry.raw).toBe(raw);
  expect(open().entry.backup).toBe(backup);
  expect(open().checkpoint!.p.hp).toBe(62);
  expect(open().entry.file!.state.p.hp).toBe(21);
});

test("offline deletion survives a lost upload response and cannot be undone by a stale tab", async () => {
  const { open, remote, rows, sync } = fixture();
  const a = open();
  expect(a.save(new Game(7))).toBe(true);
  const stale = open();
  const write = remote.write;
  remote.write = async (...args) => {
    await write(...args);
    a.remove();
    throw Error("response lost");
  };
  await expect(sync()).rejects.toThrow("response lost");
  expect(rows.size).toBe(1);
  expect(open().entry.empty).toBe(true);
  expect(stale.save(new Game(9))).toBe(false);
  remote.write = write;
  await sync();
  await sync();
  expect(rows.size).toBe(0);
  expect(open().entry.empty).toBe(true);
});

test("reusing a slot during a pending delete keeps the replacement and drops the old backup", async () => {
  const { open, remote, rows, sync } = fixture();
  const a = open();
  a.save(new Game(7));
  await sync();
  a.remove();
  const write = remote.write;
  remote.write = async (...args) => {
    await write(...args);
    expect(open().save(new Game(55), "new")).toBe(true);
  };
  await sync();
  expect(rows.size).toBe(0);
  remote.write = write;
  await sync();
  expect(rows.get(1)).toMatchObject({
    payload: open().entry.raw,
    backup: null,
  });
  expect(open().entry.file!.state.seed).toBe(55);
});

test("conflicts require an explicit choice against the same local and cloud versions", async () => {
  const { db, open, rows, remote, sync } = fixture();
  const a = open();
  a.save(new Game(7));
  await sync();
  const server = rows.get(1)!;
  a.remove();
  rows.set(1, { ...server, revision: "new" });
  const conflict = await sync().catch((e) => e);
  expect(conflict).toBeInstanceOf(SlotConflict);
  expect(open().entry.empty).toBe(true);
  expect(rows.size).toBe(1);
  rows.set(1, { ...server, revision: "newer" });
  await expect(
    synchronize(db, remote, { conflict, keep: "local" }),
  ).rejects.toBeInstanceOf(SlotConflict);
  const fresh = await sync().catch((e) => e);
  await synchronize(db, remote, { conflict: fresh, keep: "cloud" });
  expect(open().entry.raw).toBe(server.payload);
  open().remove();
  rows.set(1, { ...server, revision: "latest" });
  const last = await sync().catch((e) => e);
  await synchronize(db, remote, { conflict: last, keep: "local" });
  expect(rows.size).toBe(0);
  expect(open().entry.empty).toBe(true);
});

test("invalid cloud data and quota failures preserve both local generations without blocking other slots", async () => {
  const { db, open, rows, sync } = fixture();
  const a = open();
  const g = new Game(33);
  a.save(g);
  g.p.hp = 39;
  a.save(g);
  await sync();
  const { raw, backup } = a.entry;
  const old = rows.get(1)!;
  rows.set(1, { ...old, backup: "invalid", revision: "invalid" });
  open(2).save(new Game(2));
  await expect(sync()).rejects.toThrow();
  expect(rows.has(2)).toBe(true);
  expect(open().entry.raw).toBe(raw);
  expect(open().entry.backup).toBe(backup);
  rows.set(1, { ...old, backup: null, revision: "changed" });
  const write = db.setItem;
  db.setItem = (k, v) => {
    if (k === keyOf(1)) throw new DOMException("full", "QuotaExceededError");
    write(k, v);
  };
  await expect(sync()).rejects.toThrow("full");
  expect(open().entry.raw).toBe(raw);
  expect(open().entry.backup).toBe(backup);
});

test("an unrelated session cannot upload or erase another player's data", async () => {
  const { open, rows, remote, sync } = fixture();
  open().save(new Game(41));
  await sync();
  const original = rows.get(1);
  remote.owner = "other";
  open().remove();
  await expect(sync()).rejects.toThrow("身分");
  expect(rows.get(1)).toBe(original);
});

test("download rejected when a local write arrives during the fetch", async () => {
  const { open, rows, remote, sync, db } = fixture();
  const a = open();
  a.save(new Game(41));
  await sync();
  db.removeItem(keyOf(1));
  const row = rows.get(1)!;
  const read = remote.load;
  remote.load = async () => {
    remote.load = read; // Only the original download races the local edit.
    open().save(new Game(12));
    return row;
  };
  await expect(sync()).rejects.toThrow("變更");
  expect(open().entry.file!.state.seed).toBe(12);
  await sync();
  expect(rows.get(1)?.payload).toBe(open().entry.raw);
});

test("failed local removal cannot be reported or queued as a cloud deletion", async () => {
  const { open, sync, db, rows } = fixture();
  const a = open();
  a.save(new Game(7));
  await sync();
  db.removeItem = () => {
    throw new DOMException("denied", "SecurityError");
  };
  expect(() => a.remove()).toThrow("denied");
  await sync();
  expect(rows.size).toBe(1);
  expect(open().entry.raw).toBe(a.entry.raw);
});

test("a full device keeps both legacy copies until the remote readback matches, even after a failed attempt", async () => {
  const { db, remote, rows, open } = fixture();
  const old = open();
  const g = new Game(16);
  old.save(g);
  g.key("f");
  old.save(g);
  const { raw, backup } = old.entry;
  db.setItem = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  const shelf = new CloudLibrary(db);
  const load = remote.load;
  remote.load = async (slot, revision) => ({
    ...(await load(slot, revision)),
    backup: null,
  });
  await expect(shelf.refresh(remote)).rejects.toThrow("讀回");
  expect(open().entry.raw).toBe(raw);
  expect(open().entry.backup).toBe(backup);
  remote.load = load;
  await shelf.refresh(remote);
  expect(open().entry.empty).toBe(true);
  expect(shelf.released).toEqual(raw!.length + backup!.length);
  expect(rows.get(1)).toMatchObject({ payload: raw, backup });
  const reload = new CloudLibrary(db);
  await reload.refresh(remote);
  expect(reload.list()[0].raw).toBe(raw);
  expect(reload.list()[0].backup).toBe(backup);
  expect(open().entry.empty).toBe(true);
});

test("an existing sync mark cannot cause an unverified legacy file to be discarded", async () => {
  const { db, remote, open, sync } = fixture();
  const a = open();
  a.save(new Game(5));
  await sync();
  const changed = new Archive(
    readSlot(1, () => db),
    () => db,
  );
  changed.save(new Game(74));
  const shelf = new CloudLibrary(db);
  await expect(shelf.refresh(remote)).rejects.toBeInstanceOf(SlotConflict);
  expect(open().entry.raw).toBe(changed.entry.raw);
  expect(open().entry.backup).toBe(changed.entry.backup);
});

test("manual snapshots capture at tap, protect old worlds until success and leave no saved payload on disk", async () => {
  const { db, remote, rows, open } = fixture();
  const shelf = new CloudLibrary(db);
  const a = new Archive(shelf.list()[0], shelf.store);
  const g = new Game(7);
  a.remember(g, true);
  expect(a.canRetry).toBe(true);
  expect(a.unsaved(g)).toBe(true);
  const frozen = a.prepare(g);
  g.key("f");
  expect(rows.size).toBe(0);
  a.accepted(await shelf.change(a.entry, frozen, remote));
  expect(a.entry.file!.state.p.lamp).toBe(false);
  expect(a.unsaved(g)).toBe(true);
  a.accepted(await shelf.change(a.entry, a.prepare(g), remote));
  expect(a.entry.previous!.state.p.lamp).toBe(false);
  expect(a.unsaved(g)).toBe(false);
  const newer = new Game(8);
  a.remember(newer, true);
  await expect(shelf.change(a.entry, a.prepare(newer), null)).rejects.toThrow(
    "離線",
  );
  expect(shelf.list()[0].file!.state.seed).toBe(7);
  a.accepted(await shelf.change(a.entry, a.prepare(newer), remote));
  expect(a.entry.backup).toBeNull();
  expect(rows.get(1)?.backup).toBeNull();
  expect(open().entry.empty).toBe(true);
});

test("manual save protects a newer server revision, and death cannot overwrite a safe checkpoint", async () => {
  const { db, remote, rows } = fixture();
  const shelf = new CloudLibrary(db);
  const a = new Archive(shelf.list()[0], shelf.store);
  const g = new Game(66);
  a.remember(g, true);
  a.accepted(await shelf.change(a.entry, a.prepare(g), remote));
  const row = rows.get(1)!;
  rows.set(1, { ...row, revision: "another-tab" });
  g.key("f");
  await expect(
    shelf.change(a.entry, a.prepare(g), remote),
  ).rejects.toBeInstanceOf(SlotConflict);
  expect(rows.get(1)?.payload).toBe(row.payload);
  g.end = "迷失霧港";
  expect(() => a.prepare(g)).toThrow();
  expect(a.retry()?.p.lamp).toBe(false);
});

test("a deleted cloud revision is never recreated automatically by a legacy cache", async () => {
  const { open, rows, db, remote, sync } = fixture();
  const old = open();
  old.save(new Game(49));
  await sync();
  rows.clear();
  const library = new CloudLibrary(db);
  const conflict = await library.refresh(remote).catch((e) => e);
  expect(conflict).toBeInstanceOf(SlotConflict);
  expect(rows.size).toBe(0);
  expect(open().entry.raw).toBe(old.entry.raw);
  await library.refresh(remote, { conflict, keep: "cloud" });
  expect(library.hasLocal).toBe(false);
  expect(library.released).toBe(0);
  expect(open().entry.empty).toBe(true);
  expect(rows.size).toBe(0);
});

test("already synced copies are verified and removed without rewriting the remote version", async () => {
  const { open, rows, db, remote, sync } = fixture();
  const old = open();
  old.save(new Game(53));
  await sync();
  const snapshot = rows.get(1);
  const library = new CloudLibrary(db);
  let reads = 0;
  const load = remote.load;
  remote.load = async (...params) => {
    reads++;
    return load(...params);
  };
  await library.refresh(remote);
  expect(reads).toBe(1);
  expect(rows.get(1)).toBe(snapshot);
  expect(open().entry.empty).toBe(true);
  expect(library.list()[0].raw).toBe(snapshot?.payload);
});

test("another tab's change during verification blocks both local cleanup and offline removal", async () => {
  const { open, db, remote } = fixture();
  open().save(new Game(8));
  const library = new CloudLibrary(db);
  const read = remote.load;
  remote.load = async (...args) => {
    open().save(new Game(9));
    return read(...args);
  };
  await expect(library.refresh(remote)).rejects.toThrow("另一分頁");
  await expect(
    library.change(library.list()[0], (a) => a.remove(), null),
  ).rejects.toThrow("另一分頁");
  expect(open().entry.file?.state.seed).toBe(9);
  expect(open().entry.previous?.state.seed).toBe(8);
  expect(library.released).toBe(0);
});
