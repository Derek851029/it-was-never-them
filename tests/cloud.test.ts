import { expect, test } from "vitest";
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
  remote.load = async () => {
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
