"use client";

import { useEffect, useState } from "react";
import { fetchCloudinarySettingsCached } from "@/lib/cloudinary/clientCache";
import type {
  CloudinaryAccountPublic,
  CloudinaryAccountUsagePublic,
} from "@/lib/cloudinary/types";

export function useProjectCloudinaryUsage(
  cloudinaryAccountId: string | null,
  options?: { enabled?: boolean }
) {
  const enabled = options?.enabled ?? true;
  const [account, setAccount] = useState<CloudinaryAccountPublic | null>(null);
  const [usage, setUsage] = useState<CloudinaryAccountUsagePublic | null>(null);
  const [loading, setLoading] = useState(
    Boolean(cloudinaryAccountId && enabled)
  );

  useEffect(() => {
    if (!cloudinaryAccountId || !enabled) {
      if (!cloudinaryAccountId) {
        setAccount(null);
        setUsage(null);
      }
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const json = await fetchCloudinarySettingsCached();
        if (!json || cancelled) return;

        const matchedAccount =
          json.accounts.find((entry) => entry.id === cloudinaryAccountId) ??
          null;
        const matchedUsage =
          json.usage.find((entry) => entry.accountId === cloudinaryAccountId) ??
          null;

        setAccount(matchedAccount);
        setUsage(matchedUsage);
      } catch {
        // Non-blocking: project page works without usage data.
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [cloudinaryAccountId, enabled]);

  return { account, usage, loading };
}
