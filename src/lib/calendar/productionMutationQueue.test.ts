import { describe, expect, it } from "vitest";
import { createKeyedMutationQueue } from "./productionMutationQueue";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("createKeyedMutationQueue", () => {
  it("serializes mutations for the same card and reports drained only on the last one", async () => {
    const queue = createKeyedMutationQueue();
    const order: string[] = [];
    const drainedFlags: boolean[] = [];

    const first = deferred<string>();
    const second = deferred<string>();

    const p1 = queue.enqueue(
      "card-1",
      async () => {
        order.push("start-1");
        const val = await first.promise;
        order.push("end-1");
        return val;
      },
      {
        onSuccess: (_res, drained) => drainedFlags.push(drained),
      }
    );

    const p2 = queue.enqueue(
      "card-1",
      async () => {
        order.push("start-2");
        const val = await second.promise;
        order.push("end-2");
        return val;
      },
      {
        onSuccess: (_res, drained) => drainedFlags.push(drained),
      }
    );

    await Promise.resolve();
    expect(queue.getPendingCount("card-1")).toBe(2);
    expect(order).toEqual(["start-1"]);

    first.resolve("r1");
    await p1;

    expect(order).toEqual(["start-1", "end-1", "start-2"]);
    expect(drainedFlags).toEqual([false]);
    expect(queue.getPendingCount("card-1")).toBe(1);

    second.resolve("r2");
    await p2;

    expect(order).toEqual(["start-1", "end-1", "start-2", "end-2"]);
    expect(drainedFlags).toEqual([false, true]);
    expect(queue.getPendingCount("card-1")).toBe(0);
    expect(queue.getTotalPendingCount()).toBe(0);
  });

  it("runs mutations for different cards concurrently", async () => {
    const queue = createKeyedMutationQueue();
    const started: string[] = [];

    const a = deferred<void>();
    const b = deferred<void>();

    const pa = queue.enqueue("card-a", async () => {
      started.push("a");
      await a.promise;
    });
    const pb = queue.enqueue("card-b", async () => {
      started.push("b");
      await b.promise;
    });

    await Promise.resolve();
    expect(started).toEqual(["a", "b"]);
    expect(queue.getTotalPendingCount()).toBe(2);

    b.resolve();
    await pb;
    expect(queue.getPendingCount("card-b")).toBe(0);
    expect(queue.getPendingCount("card-a")).toBe(1);

    a.resolve();
    await pa;
    expect(queue.getTotalPendingCount()).toBe(0);
  });

  it("does not poison the queue when an earlier mutation rejects", async () => {
    const queue = createKeyedMutationQueue();
    const errors: unknown[] = [];
    const results: string[] = [];

    const p1 = queue.enqueue(
      "card-1",
      async () => {
        throw new Error("boom");
      },
      {
        onError: (err) => errors.push(err),
      }
    );

    const p2 = queue.enqueue(
      "card-1",
      async () => "ok",
      {
        onSuccess: (res) => results.push(res),
      }
    );

    await Promise.all([p1, p2]);

    expect(errors).toHaveLength(1);
    expect(results).toEqual(["ok"]);
    expect(queue.getPendingCount("card-1")).toBe(0);
  });
});
