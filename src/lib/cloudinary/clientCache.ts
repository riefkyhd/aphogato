import type {
  CloudinaryAccountPublic,
  CloudinaryAccountUsagePublic,
} from "@/lib/cloudinary/types";

export type CloudinarySettingsPayload = {
  accounts: CloudinaryAccountPublic[];
  defaultAccountId: string;
  usage: CloudinaryAccountUsagePublic[];
  newProjectHint: {
    defaultUsage: CloudinaryAccountUsagePublic | null;
    suggestedAccountId: string | null;
    message: string | null;
  };
};

const CACHE_TTL_MS = 5 * 60 * 1000;

let cachedPayload: { data: CloudinarySettingsPayload; expiresAt: number } | null =
  null;
let inflightPromise: Promise<CloudinarySettingsPayload | null> | null = null;

export function invalidateCloudinarySettingsCache(): void {
  cachedPayload = null;
  inflightPromise = null;
}

export async function fetchCloudinarySettingsCached(options?: {
  refresh?: boolean;
}): Promise<CloudinarySettingsPayload | null> {
  const forceRefresh = Boolean(options?.refresh);

  if (!forceRefresh && cachedPayload && Date.now() < cachedPayload.expiresAt) {
    return cachedPayload.data;
  }

  if (!forceRefresh && inflightPromise) {
    return inflightPromise;
  }

  const url = forceRefresh
    ? "/api/settings/cloudinary?refresh=1"
    : "/api/settings/cloudinary";

  const nextPromise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const json = (await res.json()) as CloudinarySettingsPayload;
      cachedPayload = {
        data: json,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };
      return json;
    } catch {
      return null;
    } finally {
      if (!forceRefresh) {
        inflightPromise = null;
      }
    }
  })();

  if (!forceRefresh) {
    inflightPromise = nextPromise;
  }

  return nextPromise;
}
