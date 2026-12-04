export type ClientNameOption = {
  id: string;
  name: string;
};

const CACHE_TTL_MS = 5 * 60 * 1000;

let cachedNames: { data: ClientNameOption[]; expiresAt: number } | null = null;
let inflightPromise: Promise<ClientNameOption[]> | null = null;

export function invalidateClientNamesCache(): void {
  cachedNames = null;
  inflightPromise = null;
}

export async function fetchClientNamesCached(): Promise<ClientNameOption[]> {
  if (cachedNames && Date.now() < cachedNames.expiresAt) {
    return cachedNames.data;
  }

  if (inflightPromise) {
    return inflightPromise;
  }

  const nextPromise = (async () => {
    try {
      const res = await fetch("/api/clients?fields=names");
      if (!res.ok) return [];
      const json = await res.json();
      const rows = Array.isArray(json) ? (json as ClientNameOption[]) : [];
      cachedNames = {
        data: rows,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };
      return rows;
    } catch {
      return [];
    } finally {
      inflightPromise = null;
    }
  })();

  inflightPromise = nextPromise;
  return nextPromise;
}
