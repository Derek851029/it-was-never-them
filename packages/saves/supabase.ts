import { createClient } from "@supabase/supabase-js";
import type { Remote, Pair } from "./sync";

export function connect(url: string, key: string) {
  const client = createClient(url, key, {
    auth: { detectSessionInUrl: false },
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
