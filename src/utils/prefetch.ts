import type { ChapterId } from '../data/world';

export type ActChunkKey =
  | 'builder'
  | 'systems'
  | 'lab'
  | 'vault'
  | 'offers'
  | 'credits';

/**
 * Resolve which lazy act/section chunks should be speculatively prefetched
 * during browser idle time after arriving at `activeChapterId`.
 */
export function resolveNextActPrefetchTargets(
  activeChapterId: ChapterId,
  vaultUnlocked: boolean
): ActChunkKey[] {
  switch (activeChapterId) {
    case 'operator':
      return ['builder'];
    case 'builder':
      return ['systems'];
    case 'systems':
      return vaultUnlocked ? ['lab', 'vault', 'offers'] : ['lab', 'offers'];
    case 'lab':
      return vaultUnlocked ? ['vault', 'offers', 'credits'] : ['offers', 'credits'];
    case 'credits':
    default:
      return vaultUnlocked ? ['vault'] : [];
  }
}

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (
    cb: (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void,
    options?: { timeout: number }
  ) => number;
  cancelIdleCallback?: (id: number) => void;
};

/**
 * Prefetch upcoming lazy chunks once during browser idle time via requestIdleCallback
 * (falling back to setTimeout when unavailable). Returns a cancellation callback.
 */
export function scheduleActPrefetch(
  targets: readonly ActChunkKey[],
  loaders: Record<ActChunkKey, () => Promise<unknown>>,
  prefetched: Set<ActChunkKey>
): () => void {
  if (typeof window === 'undefined' || targets.length === 0) {
    return () => {};
  }

  const pending = targets.filter((key) => !prefetched.has(key));
  if (pending.length === 0) {
    return () => {};
  }

  const win = window as IdleCallbackWindow;
  const runPrefetch = () => {
    for (const key of pending) {
      if (prefetched.has(key)) continue;
      prefetched.add(key);
      const load = loaders[key];
      if (load) {
        void load().catch(() => {
          prefetched.delete(key);
        });
      }
    }
  };

  if (typeof win.requestIdleCallback === 'function') {
    const idleId = win.requestIdleCallback(() => runPrefetch(), { timeout: 1500 });
    return () => {
      if (typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }

  const timerId = window.setTimeout(runPrefetch, 120);
  return () => window.clearTimeout(timerId);
}
