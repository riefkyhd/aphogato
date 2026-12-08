import { describe, expect, it, vi } from "vitest";
import { probeConnectivity } from "@/lib/hooks/useOnlineStatus";

describe("probeConnectivity", () => {
  it("returns true when the lightweight HEAD probe receives any HTTP response", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, { status: 200 })
    );

    const result = await probeConnectivity(fetchMock, 4000);

    expect(result).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "/manifest.webmanifest",
      expect.objectContaining({
        method: "HEAD",
        cache: "no-store",
      })
    );
  });

  it("returns true even on non-2xx HTTP status (server is still reachable)", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, { status: 503 })
    );

    const result = await probeConnectivity(fetchMock, 4000);
    expect(result).toBe(true);
  });

  it("returns false when fetch rejects due to network failure", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("Failed to fetch"));

    const result = await probeConnectivity(fetchMock, 4000);
    expect(result).toBe(false);
  });

  it("returns false when the probe times out and aborts", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn<typeof fetch>().mockImplementation(
        (_input, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
          })
      );

      const pending = probeConnectivity(fetchMock, 50);
      await vi.advanceTimersByTimeAsync(60);

      expect(await pending).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
