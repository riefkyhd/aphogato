"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchCloudinarySettingsCached,
  type CloudinarySettingsPayload,
} from "@/lib/cloudinary/clientCache";
import type {
  CloudinaryAccountPublic,
  CloudinaryAccountUsagePublic,
} from "@/lib/cloudinary/types";

export function useNewProjectCloudinaryOptions() {
  const [accounts, setAccounts] = useState<CloudinaryAccountPublic[]>([]);
  const [usage, setUsage] = useState<CloudinaryAccountUsagePublic[]>([]);
  const [defaultAccountId, setDefaultAccountId] = useState("");
  const [hint, setHint] =
    useState<CloudinarySettingsPayload["newProjectHint"] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const json = await fetchCloudinarySettingsCached();
        if (!json || cancelled) return;
        setAccounts(json.accounts);
        setUsage(json.usage);
        setDefaultAccountId(json.defaultAccountId);
        setHint(json.newProjectHint);
      } catch {
        // Non-blocking: project creation still works without usage data.
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const suggestedAccountId = hint?.suggestedAccountId ?? null;

  const initialAccountId = useMemo(() => {
    if (suggestedAccountId) return suggestedAccountId;
    if (defaultAccountId) return defaultAccountId;
    return accounts[0]?.id ?? "";
  }, [suggestedAccountId, defaultAccountId, accounts]);

  return {
    accounts,
    usage,
    defaultAccountId,
    suggestedAccountId,
    initialAccountId,
    hint,
    loading,
  };
}
