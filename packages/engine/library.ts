import { AssetContainer, LoadAssetContainerAsync, Scene } from "./babylon";

// Resolve to templates only. The next visibility pass owns instantiation.
// A late network response cannot resurrect a departed actor or room.
export function library(scene: Scene) {
  const loaded = new Map<string, AssetContainer>();
  const pending = new Map<string, Promise<void>>();
  const demand = new Map<string, number>();
  const failed = new Set<string>();
  function request(url: string) {
    if (scene.isDisposed || loaded.has(url) || failed.has(url)) return;
    const current = pending.get(url);
    if (current) return current;
    const job = LoadAssetContainerAsync(url, scene)
      .then((asset) => {
        if (scene.isDisposed) asset.dispose();
        else loaded.set(url, asset);
      })
      .catch((error) => {
        console.warn(url, error);
        failed.add(url);
      })
      .finally(() => pending.delete(url));
    pending.set(url, job);
    return job;
  }
  scene.onDisposeObservable.addOnce(() => {
    for (const asset of loaded.values()) asset.dispose();
    loaded.clear();
  });
  return {
    request,
    get(url: string) {
      // Ignore single-frame visibility at portals or on an abrupt camera cut.
      const now = scene.getFrameId();
      if (demand.get(url) === now - 1) void request(url);
      demand.set(url, now);
      return loaded.get(url);
    },
    failed,
  };
}
export type Library = ReturnType<typeof library>;
