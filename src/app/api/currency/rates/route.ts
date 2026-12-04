import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api/requireAuth";

export const runtime = "nodejs";

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const FETCH_TIMEOUT_MS = 4000;
const MAX_MEMORY_CACHE_ENTRIES = 500;
const CURRENCY_CODE_RE = /^[A-Z]{3}$/;

type RatePayload = {
  currency: string;
  rateToIdr: number;
  fetchedAt: string;
  source: string;
};

const memoryRateCache = new Map<
  string,
  { payload: RatePayload; expiresAt: number }
>();
const inflightRateFetches = new Map<string, Promise<RatePayload | null>>();

function setBoundedRateCache(currency: string, payload: RatePayload, ttlMs = CACHE_TTL_MS) {
  if (
    !memoryRateCache.has(currency) &&
    memoryRateCache.size >= MAX_MEMORY_CACHE_ENTRIES
  ) {
    const oldestKey = memoryRateCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryRateCache.delete(oldestKey);
    }
  }
  memoryRateCache.set(currency, {
    payload,
    expiresAt: Date.now() + ttlMs,
  });
}

async function fetchFromOpenErApi(currency: string): Promise<number | null> {
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${currency}`, {
      next: { revalidate: 3600 },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rate = data?.rates?.IDR;
    return typeof rate === "number" && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}

async function fetchFromFrankfurter(currency: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?base=${currency}&symbols=IDR`,
      {
        next: { revalidate: 3600 },
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rate = data?.rates?.IDR;
    return typeof rate === "number" && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}

const FRESH_CACHE_HEADERS = {
  "Cache-Control": "private, max-age=3600, stale-while-revalidate=3600",
} as const;
const STALE_CACHE_HEADERS = {
  "Cache-Control": "private, max-age=300",
} as const;

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  const url = new URL(req.url);
  const fromParam = (url.searchParams.get("from") || "SGD").trim().toUpperCase();

  if (!CURRENCY_CODE_RE.test(fromParam)) {
    return NextResponse.json(
      { error: "Invalid currency code" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (fromParam === "IDR") {
    return NextResponse.json(
      {
        currency: "IDR",
        rateToIdr: 1,
        fetchedAt: new Date().toISOString(),
        source: "fixed",
      },
      { headers: FRESH_CACHE_HEADERS }
    );
  }

  // 1. Check bounded in-memory cache first
  const memCached = memoryRateCache.get(fromParam);
  if (memCached && Date.now() < memCached.expiresAt) {
    return NextResponse.json(memCached.payload, { headers: FRESH_CACHE_HEADERS });
  }

  // 2. Deduplicate concurrent misses for the same currency
  let inflight = inflightRateFetches.get(fromParam);
  if (!inflight) {
    inflight = (async (): Promise<RatePayload | null> => {
      try {
        let cachedRow: { rate_to_idr: number; fetched_at: string } | null = null;
        try {
          const { data } = await supabase
            .from("exchange_rate_cache")
            .select("rate_to_idr, fetched_at")
            .eq("base_currency", fromParam)
            .maybeSingle();
          if (data) {
            cachedRow = data;
            const ageMs = Date.now() - new Date(data.fetched_at).getTime();
            if (ageMs < CACHE_TTL_MS) {
              const payload: RatePayload = {
                currency: fromParam,
                rateToIdr: Number(data.rate_to_idr),
                fetchedAt: data.fetched_at,
                source: "cache",
              };
              setBoundedRateCache(
                fromParam,
                payload,
                Math.max(60_000, CACHE_TTL_MS - ageMs)
              );
              return payload;
            }
          }
        } catch {
          // If DB cache table read fails, continue to external fetch
        }

        let liveRate = await fetchFromOpenErApi(fromParam);
        let provider = "open.er-api.com";
        if (!liveRate) {
          liveRate = await fetchFromFrankfurter(fromParam);
          provider = "frankfurter";
        }

        if (liveRate) {
          const nowIso = new Date().toISOString();
          const payload: RatePayload = {
            currency: fromParam,
            rateToIdr: liveRate,
            fetchedAt: nowIso,
            source: provider,
          };
          setBoundedRateCache(fromParam, payload, CACHE_TTL_MS);

          // Non-blocking DB cache upsert
          void Promise.resolve(
            supabase.from("exchange_rate_cache").upsert({
              base_currency: fromParam,
              target_currency: "IDR",
              rate_to_idr: liveRate,
              fetched_at: nowIso,
            })
          ).catch(() => {});

          return payload;
        }

        if (cachedRow) {
          const stalePayload: RatePayload = {
            currency: fromParam,
            rateToIdr: Number(cachedRow.rate_to_idr),
            fetchedAt: cachedRow.fetched_at,
            source: "stale_cache",
          };
          setBoundedRateCache(fromParam, stalePayload, 5 * 60 * 1000);
          return stalePayload;
        }

        return null;
      } finally {
        inflightRateFetches.delete(fromParam);
      }
    })();
    inflightRateFetches.set(fromParam, inflight);
  }

  const resolved = await inflight;
  if (resolved) {
    return NextResponse.json(resolved, {
      headers:
        resolved.source === "stale_cache"
          ? STALE_CACHE_HEADERS
          : FRESH_CACHE_HEADERS,
    });
  }

  return NextResponse.json(
    { error: `Unable to fetch exchange rate for ${fromParam}` },
    { status: 502, headers: { "Cache-Control": "no-store" } }
  );
}
