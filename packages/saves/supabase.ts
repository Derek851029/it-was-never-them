import { createClient } from "@supabase/supabase-js";
import { createStore, get, set, del } from "idb-keyval";
import type { Remote, Pair } from "./sync";

// The SDK's localStorage write probe can fall back to an ephemeral session
// when a phone is full. A migrated save must remain accessible after reload.
// Only Auth uses this fallback. Game snapshots never enter IndexedDB.
function sessionStore() {
  const fallback = createStore("fog-identity", "auth");
  return {
    async getItem(name: string) {
      const value = localStorage.getItem(name);
      if (value !== null) return value;
      return (await get<string>(name, fallback).catch(() => null)) ?? null;
    },
    async setItem(name: string, value: string) {
      try {
        localStorage.setItem(name, value);
      } catch (error) {
        if (!(error instanceof Error && error.name === "QuotaExceededError"))
          throw error;
        await set(name, value, fallback);
        localStorage.removeItem(name);
        return;
      }
      await del(name, fallback).catch(() => undefined);
    },
    async removeItem(name: string) {
      localStorage.removeItem(name);
      await del(name, fallback).catch(() => undefined);
    },
  };
}

export function connect(url: string, key: string) {
  const client = createClient(url, key, {
    auth: {
      detectSessionInUrl: false,
      storage: typeof window === "undefined" ? undefined : sessionStore(),
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          signal: AbortSignal.timeout(12000),
        }),
    },
  });
  return async (register: boolean): Promise<Remote | null> => {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    let session = data.session;
    if (!session) {
      if (!register) return null;
      const result = await client.auth.signInAnonymously();
      if (result.error) throw result.error;
      session = result.data.session;
      const stored = await client.auth.getSession();
      if (!session || stored.data.session?.user.id !== session.user.id)
        throw Error("無法保留匿名身分，請先匯出旅程");
    }
    if (!session) throw Error("沒有雲端連線");
    const owner = session.user.id;
    const table = () => client.from("game_saves");
    return {
      owner,
      async versions() {
        const { data } = await table()
          .select("slot,revision")
          .eq("user_id", owner)
          .throwOnError();
        return new Map(data.map((row) => [row.slot, row.revision]));
      },
      async load(slot, revision) {
        const { data } = await table()
          .select("payload,backup")
          .eq("user_id", owner)
          .eq("slot", slot)
          .eq("revision", revision)
          .single<Pair>()
          .throwOnError();
        return data;
      },
      async write(slot, expected, next) {
        // RLS is the authorization boundary. The extra filters prevent a
        // stale client from updating or deleting a different generation.
        const change = next
          ? expected
            ? table().update(next)
            : table().insert({ ...next, slot, user_id: owner })
          : table().delete();
        if (expected)
          change.eq("user_id", owner).eq("slot", slot).eq("revision", expected);
        else if (!next) throw Error("未指定刪除版本");
        await change.select("slot").single().throwOnError();
      },
    };
  };
}
