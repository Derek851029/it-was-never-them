import { touch } from "../shared/device";
import {
  AssetContainer,
  LoadAssetContainerAsync,
  Scene,
  type TransformNode,
} from "./babylon";

const libraries = new WeakMap<Scene, ReturnType<typeof createLibrary>>();
export function library(scene: Scene) {
  let shared = libraries.get(scene);
  if (!shared) {
    shared = createLibrary(scene);
    libraries.set(scene, shared);
  }
  return shared;
}
export type Library = ReturnType<typeof library>;
function createLibrary(scene: Scene) {
  const mobile = touch;
  const capacity = mobile ? 6 : 16,
    limit = mobile ? 2 : 4;
  const loaded = new Map<
    string,
    { asset: AssetContainer; refs: number; last: number }
  >();
  const pending = new Map<string, Promise<void>>(),
    demand = new Map<string, number>(),
    failed = new Set<string>();
  const queue: { url: string; done: () => void }[] = [];
  let active = 0,
    closed = false,
    peak = 0,
    evictions = 0;
  function pump() {
    while (!closed && active < limit && queue.length) {
      const { url, done } = queue.shift()!;
      active++;
      peak = Math.max(peak, active);
      void LoadAssetContainerAsync(url, scene)
        .then((asset) => {
          if (closed || scene.isDisposed) asset.dispose();
          else loaded.set(url, { asset, refs: 0, last: scene.getFrameId() });
        })
        .catch((error) => {
          if (!closed) {
            console.warn(url, error);
            failed.add(url);
          }
        })
        .finally(() => {
          active--;
          pending.delete(url);
          done();
          pump();
        });
    }
  }
  function request(url: string) {
    if (closed || loaded.has(url) || failed.has(url)) return;
    const current = pending.get(url);
    if (current) return current;
    const job = new Promise<void>((done) => queue.push({ url, done }));
    pending.set(url, job);
    pump();
    return job;
  }
  // Live models may share materials or geometry with templates. Only evict
  // unreferenced templates, after the visibility pass has attached all users.
  scene.onAfterRenderObservable.add(() => {
    const now = scene.getFrameId();
    if (now % 30) return;
    const idle = [...loaded]
      .filter(([, v]) => !v.refs)
      .sort((a, b) => b[1].last - a[1].last);
    idle.forEach(([url, v], i) => {
      const age = now - v.last;
      if (age < 3 || (i < capacity && age < (mobile ? 900 : 3600))) return;
      loaded.delete(url);
      demand.delete(url);
      v.asset.dispose();
      evictions++;
    });
  });
  scene.onDisposeObservable.addOnce(() => {
    closed = true;
    for (const job of queue.splice(0)) job.done();
    for (const { asset } of loaded.values()) asset.dispose();
    loaded.clear();
    pending.clear();
    demand.clear();
    libraries.delete(scene);
  });
  return {
    request,
    failed,
    pin(url: string, owner: TransformNode) {
      const v = loaded.get(url)!;
      v.refs++;
      owner.onDisposeObservable.addOnce(() => {
        v.refs--;
        v.last = scene.getFrameId();
      });
    },
    get(url: string) {
      const now = scene.getFrameId(),
        v = loaded.get(url);
      if (v) {
        v.last = now;
        return v.asset;
      }
      if (demand.get(url) === now - 1) void request(url);
      demand.set(url, now);
    },
    stats: () => ({
      active,
      peak,
      limit,
      capacity,
      evictions,
      queued: queue.length,
      templates: loaded.size,
      idle: [...loaded.values()].filter((v) => !v.refs).length,
    }),
  };
}
