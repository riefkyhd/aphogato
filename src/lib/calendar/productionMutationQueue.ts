/**
 * Per-key sequential async queue for optimistic UI mutations.
 *
 * Mutations for the same key (e.g. the same production card) execute strictly
 * in FIFO order so rapid clicks (toggle Photo -> toggle Video -> move stage)
 * never race on the server, while mutations for different keys run in parallel.
 *
 * Callers receive `isLatest()` inside `onSuccess`/`onError` or via the returned
 * helper so stale responses from earlier queued mutations never overwrite newer
 * optimistic state.
 */
export interface KeyedMutationQueue {
  enqueue<T>(
    key: string,
    task: () => Promise<T>,
    handlers?: {
      onSuccess?: (result: T, isQueueDrained: boolean) => void;
      onError?: (error: unknown, isQueueDrained: boolean) => void;
    }
  ): Promise<void>;
  getPendingCount(key: string): number;
  getTotalPendingCount(): number;
}

export function createKeyedMutationQueue(): KeyedMutationQueue {
  const chains = new Map<string, Promise<void>>();
  const counts = new Map<string, number>();

  return {
    enqueue<T>(
      key: string,
      task: () => Promise<T>,
      handlers?: {
        onSuccess?: (result: T, isQueueDrained: boolean) => void;
        onError?: (error: unknown, isQueueDrained: boolean) => void;
      }
    ): Promise<void> {
      const nextCount = (counts.get(key) ?? 0) + 1;
      counts.set(key, nextCount);

      const previous = chains.get(key) ?? Promise.resolve();
      const run = previous.then(async () => {
        try {
          const result = await task();
          const remaining = (counts.get(key) ?? 1) - 1;
          if (remaining <= 0) {
            counts.delete(key);
          } else {
            counts.set(key, remaining);
          }
          handlers?.onSuccess?.(result, remaining <= 0);
        } catch (err) {
          const remaining = (counts.get(key) ?? 1) - 1;
          if (remaining <= 0) {
            counts.delete(key);
          } else {
            counts.set(key, remaining);
          }
          handlers?.onError?.(err, remaining <= 0);
        }
      });

      const settled = run.finally(() => {
        if (chains.get(key) === settled) {
          chains.delete(key);
        }
      });

      chains.set(key, settled);
      return settled;
    },

    getPendingCount(key: string): number {
      return counts.get(key) ?? 0;
    },

    getTotalPendingCount(): number {
      let total = 0;
      counts.forEach((n) => {
        total += n;
      });
      return total;
    },
  };
}
