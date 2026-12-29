"use client";

import dynamic from "next/dynamic";
import { ArrowUpRight, CalendarPlus, Check, FileDown, Link2, MessageCircle, Pencil, Plus, Receipt, RotateCcw, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { FEATURES } from "@/lib/features";
import { DashboardMain } from "@/components/layout/DashboardShell";
import { startRouteProgress } from "@/components/layout/RouteHeaderContext";
import { PrivacyLockedOverlay } from "@/components/privacy/PrivacyLockedOverlay";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";
import type { EventFormPrefill } from "@/components/calendar/EventFormModal";
import { ClientEventTools } from "@/components/quotations/ClientEventTools";
import { ClientNameInput } from "@/components/clients/ClientNameInput";
import { QuotationArchive } from "@/components/quotations/QuotationArchive";
import { QuotationPageFrame } from "@/components/quotations/QuotationPageFrame";
import { QuotationPreview } from "@/components/quotations/QuotationPreview";

const EventFormModal = dynamic(
  () =>
    import("@/components/calendar/EventFormModal").then(
      (m) => m.EventFormModal
    ),
  { ssr: false }
);

const QuotationConfirmDialog = dynamic(
  () =>
    import("@/components/quotations/QuotationConfirmDialog").then(
      (m) => m.QuotationConfirmDialog
    ),
  { ssr: false }
);
import { ServiceTagSelector } from "@/components/common/ServiceTagSelector";
import { SalesSectionNav } from "@/components/sales/SalesSectionNav";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/utils";
import {
  PageToolbarActions,
  toolbarButtonClass,
} from "@/components/ui/PageToolbarActions";
import { Tooltip } from "@/components/ui/Tooltip";
import { formatMoney, parseMoneyInput } from "@/lib/finance/formatMoney";
import { SUPPORTED_CURRENCIES } from "@/lib/currency/currencies";
import { quotationGrandTotal } from "@/lib/quotations/calculations";
import {
  createBlankQuotation,
  createEmptyDeliverable,
  createEmptyLineItem,
  isKnownDefaultQuotationTerms,
  QUOTATION_STORAGE_KEY,
  resolveDefaultQuotationTerms,
} from "@/lib/quotations/defaults";
import { useUnsavedChangesGuard } from "@/lib/hooks/useUnsavedChangesGuard";
import { peekNextBaseQuoteNumber, peekNextRevisionQuoteNumber } from "@/lib/quotations/quoteNumber";
import {
  blankQuotationSession,
  parseStoredQuotationSession,
  resolveRestoredQuotationSession,
  serializeQuotationSession,
} from "@/lib/quotations/sessionStorage";
import {
  type SavedQuotation,
  savedQuotationToDraft,
} from "@/lib/quotations/db";
import { waitForOffscreenPreviewMount } from "@/lib/quotations/quotationCapture";
import { getSiteUrl } from "@/lib/siteUrl";
import {
  buildPublicQuotationUrl,
  buildQuotationWhatsAppMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
} from "@/lib/whatsapp";
import type {
  QuotationDeliverable,
  QuotationDraft,
  QuotationLineItem,
} from "@/lib/quotations/types";
import type { CalendarEvent, PriceListItem } from "@/lib/types";

function hasDraftContent(draft: QuotationDraft): boolean {
  return Boolean(
    draft.clientName.trim() ||
      draft.clientPhone.trim() ||
      draft.clientSocial.trim() ||
      draft.projectTitle.trim() ||
      draft.eventDate.trim() ||
      draft.eventLocation.trim() ||
      draft.eventDuration.trim() ||
      draft.notes.trim() ||
      draft.lineItems.some(
        (item) => item.description.trim() || item.unitPrice > 0
      ) ||
      draft.deliverables.some((item) => item.description.trim())
  );
}

export function QuotationClient({
  priceListItems,
  initialSavedQuotations,
}: {
  priceListItems: PriceListItem[];
  initialSavedQuotations: SavedQuotation[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryQuoteId = searchParams.get("id");
  const queryProjectId = searchParams.get("project_id");
  const queryClient = searchParams.get("client");
  const queryTitle = searchParams.get("title");

  const { isLocked, requestUnlock } = usePrivacyLockContext();
  useBodyScrollLock(isLocked);

  useEffect(() => {
    if (isLocked) {
      requestUnlock({
        title: "Unlock quotations",
        description: "Enter your privacy PIN to view and manage quotations.",
      });
    }
  }, [isLocked, requestUnlock]);

  const [draft, setDraft] = useState<QuotationDraft>(() =>
    createBlankQuotation()
  );
  const [savedQuotations, setSavedQuotations] = useState(
    initialSavedQuotations
  );
  const [savedId, setSavedId] = useState<string | null>(null);
  const [revisionParentId, setRevisionParentId] = useState<string | null>(null);
  const [draftRevision, setDraftRevision] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [exporting, setExporting] = useState(false);
  const pdfExportRef = useRef<HTMLElement>(null);
  const [saving, setSaving] = useState(false);
  const [editingTerms, setEditingTerms] = useState(false);
  const termsTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [origin, setOrigin] = useState<string>(() => getSiteUrl());

  useEffect(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedQuotation | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [savingCalendarEvent, setSavingCalendarEvent] = useState(false);
  const [addedCalendarEvent, setAddedCalendarEvent] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [discardAction, setDiscardAction] = useState<
    | { type: "new" }
    | { type: "load"; item: SavedQuotation }
    | { type: "revision"; item: SavedQuotation }
    | null
  >(null);

  const activeSavedQuote = useMemo(
    () => (savedId ? savedQuotations.find((q) => q.id === savedId) ?? null : null),
    [savedId, savedQuotations]
  );

  const deferredDraft = useDeferredValue(draft);
  const draftHasContent = useMemo(() => hasDraftContent(draft), [draft]);
  const needsDiscardValue = savedId !== null || draftHasContent;
  const needsDiscardRef = useRef(needsDiscardValue);
  needsDiscardRef.current = needsDiscardValue;

  const needsDiscardConfirm = useCallback(
    () => needsDiscardRef.current,
    []
  );

  useUnsavedChangesGuard(
    hydrated && savedId === null && draftHasContent,
    "You have an unsaved quotation draft. Leave this page?"
  );

  const deepLinkKey = useMemo(() => {
    if (queryQuoteId) return `id:${queryQuoteId}`;
    if (queryProjectId || queryClient || queryTitle) {
      return `prefill:${queryProjectId ?? ""}|${queryClient ?? ""}|${queryTitle ?? ""}`;
    }
    return null;
  }, [queryQuoteId, queryProjectId, queryClient, queryTitle]);

  const hasHydratedRef = useRef(false);
  const lastProcessedDeepLinkRef = useRef<string | null>(null);
  const ignoringOldKeyRef = useRef<string | null | undefined>(undefined);
  const expectedKeyRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    setSavedQuotations(initialSavedQuotations);
  }, [initialSavedQuotations]);

  const syncQuoteUrl = useCallback(
    (nextId: string | null) => {
      const nextKey = nextId ? `id:${nextId}` : null;
      lastProcessedDeepLinkRef.current = nextKey;
      if (nextKey !== deepLinkKey) {
        ignoringOldKeyRef.current = deepLinkKey;
        expectedKeyRef.current = nextKey;
        const target = nextId
          ? `/dashboard/quotations?id=${encodeURIComponent(nextId)}`
          : "/dashboard/quotations";
        router.replace(target, { scroll: false });
      }
    },
    [deepLinkKey, router]
  );

  const loadSavedItem = useCallback(
    (
      item: SavedQuotation,
      opts?: { silent?: boolean; syncUrl?: boolean }
    ) => {
      setSavedId(item.id);
      setRevisionParentId(item.parent_id);
      setDraftRevision(item.revision);
      setDraft(savedQuotationToDraft(item));
      setAddedCalendarEvent(null);
      setEditingTerms(false);
      if (opts?.syncUrl !== false) {
        syncQuoteUrl(item.id);
      }
      if (!opts?.silent) {
        toast.success(`Loaded ${item.quote_number}`);
      }
    },
    [syncQuoteUrl]
  );

  const applyPrefillDraft = useCallback(
    (sourceList: SavedQuotation[]) => {
      setSavedId(null);
      setRevisionParentId(null);
      setDraftRevision(0);
      setAddedCalendarEvent(null);
      setEditingTerms(false);
      const blank = createBlankQuotation(peekNextBaseQuoteNumber(sourceList));
      setDraft({
        ...blank,
        projectId: queryProjectId || null,
        clientName: queryClient || "",
        projectTitle: queryTitle || "",
      });
    },
    [queryClient, queryProjectId, queryTitle]
  );

  const startNewBaseDraft = useCallback(() => {
    setSavedId(null);
    setRevisionParentId(null);
    setDraftRevision(0);
    setDraft(createBlankQuotation(peekNextBaseQuoteNumber(savedQuotations)));
    setAddedCalendarEvent(null);
    setEditingTerms(false);
    syncQuoteUrl(null);
  }, [savedQuotations, syncQuoteUrl]);

  useEffect(() => {
    if (hasHydratedRef.current) return;
    hasHydratedRef.current = true;

    if (queryQuoteId) {
      const match = initialSavedQuotations.find((q) => q.id === queryQuoteId);
      if (match) {
        lastProcessedDeepLinkRef.current = deepLinkKey;
        setSavedId(match.id);
        setRevisionParentId(match.parent_id);
        setDraftRevision(match.revision);
        setDraft(savedQuotationToDraft(match));
        setHydrated(true);
        return;
      }
    }

    if (queryProjectId || queryClient || queryTitle) {
      lastProcessedDeepLinkRef.current = deepLinkKey;
      applyPrefillDraft(initialSavedQuotations);
      setHydrated(true);
      return;
    }

    try {
      const raw = localStorage.getItem(QUOTATION_STORAGE_KEY);
      const snapshot = raw
        ? parseStoredQuotationSession(raw)
        : null;
      const resolved = snapshot
        ? resolveRestoredQuotationSession(snapshot, initialSavedQuotations)
        : blankQuotationSession(initialSavedQuotations);

      setSavedId(resolved.savedId);
      setRevisionParentId(resolved.revisionParentId);
      setDraftRevision(resolved.draftRevision);
      setDraft(resolved.draft);
    } catch {
      const blank = blankQuotationSession(initialSavedQuotations);
      setSavedId(blank.savedId);
      setRevisionParentId(blank.revisionParentId);
      setDraftRevision(blank.draftRevision);
      setDraft(blank.draft);
    } finally {
      setHydrated(true);
    }
  }, [
    applyPrefillDraft,
    deepLinkKey,
    initialSavedQuotations,
    queryClient,
    queryProjectId,
    queryQuoteId,
    queryTitle,
  ]);

  useEffect(() => {
    if (!hydrated) return;

    if (ignoringOldKeyRef.current !== undefined) {
      if (deepLinkKey === ignoringOldKeyRef.current) {
        return;
      }
      ignoringOldKeyRef.current = undefined;
      if (deepLinkKey === expectedKeyRef.current) {
        expectedKeyRef.current = undefined;
        lastProcessedDeepLinkRef.current = deepLinkKey;
        return;
      }
      expectedKeyRef.current = undefined;
    }

    if (!deepLinkKey) {
      lastProcessedDeepLinkRef.current = null;
      return;
    }

    if (lastProcessedDeepLinkRef.current === deepLinkKey) return;

    if (queryQuoteId) {
      const match = savedQuotations.find((q) => q.id === queryQuoteId);
      if (match) {
        lastProcessedDeepLinkRef.current = deepLinkKey;
        loadSavedItem(match, { silent: isLocked, syncUrl: false });
      }
      return;
    }

    if (queryProjectId || queryClient || queryTitle) {
      lastProcessedDeepLinkRef.current = deepLinkKey;
      applyPrefillDraft(savedQuotations);
    }
  }, [
    applyPrefillDraft,
    deepLinkKey,
    hydrated,
    isLocked,
    loadSavedItem,
    queryClient,
    queryProjectId,
    queryQuoteId,
    queryTitle,
    savedQuotations,
  ]);

  const latestSessionPayloadRef = useRef({
    draft,
    savedId,
    revisionParentId,
    draftRevision,
  });
  latestSessionPayloadRef.current = {
    draft,
    savedId,
    revisionParentId,
    draftRevision,
  };
  const pendingStorageFlushRef = useRef(false);

  const flushStoredDraft = useCallback(() => {
    if (!pendingStorageFlushRef.current) return;
    pendingStorageFlushRef.current = false;
    try {
      localStorage.setItem(
        QUOTATION_STORAGE_KEY,
        serializeQuotationSession(latestSessionPayloadRef.current)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    pendingStorageFlushRef.current = true;
    const timer = window.setTimeout(flushStoredDraft, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, draftRevision, flushStoredDraft, hydrated, revisionParentId, savedId]);

  useEffect(() => {
    if (!hydrated) return;
    const onPageHide = () => flushStoredDraft();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushStoredDraft();
      }
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushStoredDraft();
    };
  }, [flushStoredDraft, hydrated]);

  const updateDraft = useCallback(
    (patch: Partial<QuotationDraft>) => {
      setDraft((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [isCustomRate, setIsCustomRate] = useState(false);

  const fetchLiveRate = useCallback(
    async (currencyCode: string) => {
      if (currencyCode === "IDR") {
        updateDraft({
          currency: "IDR",
          exchangeRateToIdr: 1,
          exchangeRateDate: new Date().toISOString(),
        });
        return;
      }
      setIsFetchingRate(true);
      try {
        const res = await fetch(`/api/currency/rates?from=${currencyCode}`);
        if (!res.ok) throw new Error("Failed to fetch exchange rate");
        const data = await res.json();
        updateDraft({
          currency: currencyCode,
          exchangeRateToIdr: data.rateToIdr,
          exchangeRateDate: data.fetchedAt,
        });
        toast.success(
          `Exchange rate updated: 1 ${currencyCode} = ${formatMoney(
            data.rateToIdr,
            "IDR"
          )}`
        );
      } catch {
        toast.error("Failed to fetch live exchange rate");
      } finally {
        setIsFetchingRate(false);
      }
    },
    [updateDraft]
  );

  const handleCurrencyChange = useCallback(
    (newCurrency: string) => {
      if (newCurrency === "IDR") {
        updateDraft({
          currency: "IDR",
          exchangeRateToIdr: 1,
          exchangeRateDate: null,
        });
        setIsCustomRate(false);
      } else {
        fetchLiveRate(newCurrency);
      }
    },
    [fetchLiveRate, updateDraft]
  );

  const quotationTotal = useMemo(
    () => quotationGrandTotal(draft.lineItems),
    [draft.lineItems]
  );

  const updateLineItem = useCallback(
    (id: string, patch: Partial<QuotationLineItem>) => {
      setDraft((prev) => ({
        ...prev,
        lineItems: prev.lineItems.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
    },
    []
  );

  const updateDeliverable = useCallback(
    (id: string, patch: Partial<QuotationDeliverable>) => {
      setDraft((prev) => ({
        ...prev,
        deliverables: prev.deliverables.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
    },
    []
  );

  const addDeliverable = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      deliverables: [...prev.deliverables, createEmptyDeliverable()],
    }));
  }, []);

  const removeDeliverable = useCallback((id: string) => {
    setDraft((prev) => {
      const next = prev.deliverables.filter((item) => item.id !== id);
      return {
        ...prev,
        deliverables: next.length > 0 ? next : [createEmptyDeliverable()],
      };
    });
  }, []);

  const addLineItem = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, createEmptyLineItem()],
    }));
  }, []);

  const removeLineItem = useCallback((id: string) => {
    setDraft((prev) => {
      const next = prev.lineItems.filter((item) => item.id !== id);
      return {
        ...prev,
        lineItems: next.length > 0 ? next : [createEmptyLineItem()],
      };
    });
  }, []);

  const addFromPriceList = useCallback(
    (item: PriceListItem) => {
      setDraft((prev) => ({
        ...prev,
        lineItems: [
          ...prev.lineItems,
          {
            id: createEmptyLineItem().id,
            description: item.notes?.trim()
              ? `${item.name}, ${item.notes.trim()}`
              : item.name,
            qty: 1,
            unitPrice: item.amount,
          },
        ],
      }));
      toast.success(`Added ${item.name}`);
    },
    []
  );

  const applyRevisionDraft = useCallback(
    (source: SavedQuotation) => {
      const next = peekNextRevisionQuoteNumber(source, savedQuotations);
      setSavedId(null);
      setRevisionParentId(next.parentId);
      setDraftRevision(next.revision);
      setDraft({
        ...savedQuotationToDraft(source),
        quoteNumber: next.quoteNumber,
      });
      setEditingTerms(false);
      syncQuoteUrl(null);
      toast.success(`Revision draft ${next.quoteNumber} ready`);
    },
    [savedQuotations, syncQuoteUrl]
  );

  const requestNewDraft = useCallback(() => {
    if (needsDiscardConfirm()) {
      setDiscardAction({ type: "new" });
      return;
    }
    startNewBaseDraft();
    toast.success("New quotation started");
  }, [needsDiscardConfirm, startNewBaseDraft]);

  const requestRevision = useCallback(
    (source: SavedQuotation) => {
      if (needsDiscardConfirm()) {
        setDiscardAction({ type: "revision", item: source });
        return;
      }
      applyRevisionDraft(source);
    },
    [applyRevisionDraft, needsDiscardConfirm]
  );

  const confirmDiscard = useCallback(() => {
    if (!discardAction) return;

    switch (discardAction.type) {
      case "new":
        startNewBaseDraft();
        toast.success("New quotation started");
        break;
      case "load":
        loadSavedItem(discardAction.item);
        break;
      case "revision":
        applyRevisionDraft(discardAction.item);
        break;
    }

    setDiscardAction(null);
  }, [
    applyRevisionDraft,
    discardAction,
    loadSavedItem,
    startNewBaseDraft,
  ]);

  const handleSave = useCallback(async (): Promise<SavedQuotation | null> => {
    if (savedId) return activeSavedQuote;

    setSaving(true);
    try {
      const response = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draft,
          parentId: revisionParentId,
          revision: draftRevision,
        }),
      });
      const payload = (await response.json()) as
        | SavedQuotation
        | { error?: string };

      if (!response.ok) {
        throw new Error(
          "error" in payload && payload.error
            ? payload.error
            : "Failed to save quotation"
        );
      }

      const saved = payload as SavedQuotation;
      setSavedId(saved.id);
      setRevisionParentId(saved.parent_id);
      setDraftRevision(saved.revision);
      setSavedQuotations((prev) => {
        const next = prev.filter((item) => item.id !== saved.id);
        return [saved, ...next];
      });
      syncQuoteUrl(saved.id);
      toast.success(
        saved.revision > 0 ? "Revision saved" : "Quotation saved"
      );
      return saved;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
      return null;
    } finally {
      setSaving(false);
    }
  }, [activeSavedQuote, draft, draftRevision, revisionParentId, savedId, syncQuoteUrl]);

  const handleLoadSaved = useCallback(
    (item: SavedQuotation) => {
      if (needsDiscardConfirm()) {
        setDiscardAction({ type: "load", item });
        return;
      }
      loadSavedItem(item);
    },
    [loadSavedItem, needsDiscardConfirm]
  );

  const handleDeleteSaved = useCallback(async () => {
    if (!deleteTarget) return;

    const id = deleteTarget.id;
    setDeletingId(id);
    try {
      const response = await fetch(`/api/quotations/${id}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to delete quotation");
      }

      setSavedQuotations((prev) => prev.filter((entry) => entry.id !== id));
      if (savedId === id) {
        setSavedId(null);
        setRevisionParentId(null);
        setDraftRevision(0);
        startNewBaseDraft();
      }
      setDeleteTarget(null);
      toast.success("Quotation deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }, [deleteTarget, savedId, startNewBaseDraft]);

  const nextBaseQuoteNumber = useMemo(
    () => peekNextBaseQuoteNumber(savedQuotations),
    [savedQuotations]
  );

  const publicQuotationUrl = useMemo(
    () =>
      activeSavedQuote
        ? buildPublicQuotationUrl(origin, activeSavedQuote)
        : null,
    [activeSavedQuote, origin]
  );

  const normalizedClientPhone = useMemo(
    () => normalizeWhatsAppPhone(draft.clientPhone),
    [draft.clientPhone]
  );

  const whatsappUrl = useMemo(() => {
    if (!normalizedClientPhone) return null;
    const message = buildQuotationWhatsAppMessage(draft, {
      fallbackQuoteNumber: nextBaseQuoteNumber,
      shareUrl: publicQuotationUrl,
    });
    return buildWhatsAppUrl(normalizedClientPhone, message);
  }, [draft, nextBaseQuoteNumber, normalizedClientPhone, publicQuotationUrl]);

  const handleCopyShareLink = useCallback(async () => {
    const alreadySaved = Boolean(activeSavedQuote);
    const target = activeSavedQuote ?? (await handleSave());
    if (!target) return;

    const url = buildPublicQuotationUrl(origin, target);
    try {
      await navigator.clipboard.writeText(url);
      toast.success(
        alreadySaved
          ? "Quotation link copied"
          : "Saved & quotation link copied",
        {
          action: {
            label: "Open",
            onClick: () => {
              window.open(url, "_blank", "noopener,noreferrer");
            },
          },
        }
      );
    } catch {
      toast.error("Could not copy quotation link");
    }
  }, [activeSavedQuote, handleSave, origin]);

  const handleExportPdf = useCallback(async () => {
    setExporting(true);
    try {
      const [exportRoot, { exportQuotationPdf }] = await Promise.all([
        waitForOffscreenPreviewMount(pdfExportRef),
        import("@/lib/quotations/exportQuotationPdf"),
      ]);
      if (!exportRoot) {
        toast.error("Preview not ready for export");
        return;
      }
      await exportQuotationPdf(draft, exportRoot);
      if (whatsappUrl) {
        toast.success("Quotation PDF downloaded", {
          action: {
            label: "Send via WhatsApp",
            onClick: () => {
              window.open(whatsappUrl, "_blank", "noopener,noreferrer");
            },
          },
        });
      } else {
        toast.success("Quotation PDF downloaded");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }, [draft, whatsappUrl]);

  const canAddToCalendar = Boolean(
    draft.projectTitle.trim() && draft.eventDate.trim()
  );

  const calendarPrefill: EventFormPrefill = useMemo(() => {
    const duration = draft.eventDuration.trim();
    const noteParts = [
      draft.notes.trim(),
      duration ? `Duration: ${duration}` : "",
    ].filter(Boolean);
    return {
      title: draft.projectTitle.trim(),
      clientName: draft.clientName.trim(),
      shootDate: draft.eventDate.trim(),
      location: draft.eventLocation.trim(),
      notes: noteParts.join("\n"),
      services: draft.services,
      projectId: draft.projectId ?? null,
    };
  }, [
    draft.projectTitle,
    draft.clientName,
    draft.eventDate,
    draft.eventLocation,
    draft.notes,
    draft.eventDuration,
    draft.services,
    draft.projectId,
  ]);

  const handleSaveCalendarEvent = useCallback(
    async (payload: Record<string, unknown>) => {
      const { income_amount: incomeRaw, ...eventPayload } = payload;
      const rawIncome = typeof incomeRaw === "string" ? incomeRaw.trim() : "";
      const parsedIncome = rawIncome ? parseMoneyInput(rawIncome) : null;
      if (rawIncome && parsedIncome === null) {
        toast.error("Invalid income amount");
        return;
      }

      setSavingCalendarEvent(true);
      try {
        const res = await fetch("/api/calendar/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(eventPayload),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error ?? "Failed to add to calendar");
          return;
        }
        const created = json as CalendarEvent;

        let incomeFailed = false;
        if (parsedIncome !== null) {
          const incomeRes = await fetch("/api/finance/income", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              event_id: created.id,
              amount: parsedIncome,
              entry_date: created.shoot_date,
              client_name: created.client_name,
            }),
          });
          if (!incomeRes.ok) {
            incomeFailed = true;
          }
        }

        setCalendarModalOpen(false);
        setAddedCalendarEvent({ id: created.id, title: created.title });

        if (incomeFailed) {
          toast.warning("Event added to calendar, but income entry failed");
        } else {
          toast.success("Added to calendar", {
            action: {
              label: "View",
              onClick: () => {
                startRouteProgress();
                router.push(
                  `/dashboard/calendar?event=${encodeURIComponent(created.id)}`
                );
              },
            },
          });
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to add to calendar"
        );
      } finally {
        setSavingCalendarEvent(false);
      }
    },
    [router]
  );

  const activePrices = useMemo(
    () => priceListItems.filter((i) => i.active),
    [priceListItems]
  );
  const handleFinalInvoiceFromArchive = useCallback(
    (item: SavedQuotation) => {
      startRouteProgress();
      router.push(`/dashboard/invoices?from=${encodeURIComponent(item.id)}`);
    },
    [router]
  );
  const canSave = savedId === null;
  const discardDescription =
    discardAction?.type === "new"
      ? "Starting a new quotation will discard the current draft in this form."
      : discardAction?.type === "load"
        ? `Loading ${discardAction.item.quote_number} will replace the current draft in this form.`
        : discardAction?.type === "revision"
          ? `Creating ${peekNextRevisionQuoteNumber(discardAction.item, savedQuotations).quoteNumber} will replace the current draft in this form.`
          : "";

  return (
    <DashboardMain>
      <div className={cn(isLocked && "blur-md pointer-events-none select-none")}>
        {discardAction !== null ? (
          <QuotationConfirmDialog
            open
            title="Discard current draft?"
            description={discardDescription}
            confirmLabel="Continue"
            onClose={() => setDiscardAction(null)}
            onConfirm={confirmDiscard}
          />
        ) : null}
        {deleteTarget !== null ? (
          <QuotationConfirmDialog
            open
            title="Delete quotation?"
            description={`${deleteTarget.quote_number} will be removed from the archive. This cannot be undone.`}
            confirmLabel={deletingId ? "Deleting…" : "Delete quotation"}
            confirming={deletingId !== null}
            destructive
            onClose={() => {
              if (!deletingId) setDeleteTarget(null);
            }}
            onConfirm={() => void handleDeleteSaved()}
          />
        ) : null}
      <SalesSectionNav className="mb-6" />

      <header className="mb-8 border-b border-border pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-light tracking-[0.05em] uppercase">
              Quotation
            </h1>
            <p className="mt-2 text-[13px] text-text-secondary max-w-2xl">
              Build a client-ready quote for Muhammad Hadid Photography. Save to
              archive for administration. Your current draft also persists in
              this browser until you start a new one.
            </p>
          </div>
          <PageToolbarActions>
            {activeSavedQuote?.project_id ? (
              <Tooltip
                label="Open linked project workspace"
                className={toolbarButtonClass}
              >
                <Link
                  href={`/dashboard/${activeSavedQuote.project_id}`}
                  className="btn-primary !text-[11px] !min-h-9 !px-3 !py-2 inline-flex items-center justify-center gap-1.5 w-full"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Workspace
                </Link>
              </Tooltip>
            ) : null}
            {FEATURES.invoices ? (
              <Tooltip label="Final payment invoice" className={toolbarButtonClass}>
                <Link
                  href={
                    activeSavedQuote
                      ? `/dashboard/invoices?from=${encodeURIComponent(activeSavedQuote.id)}`
                      : "/dashboard/invoices"
                  }
                  className="btn-secondary !text-[11px] !min-h-9 !px-3 !py-2 inline-flex items-center justify-center gap-1.5 w-full"
                >
                  <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Invoice
                </Link>
              </Tooltip>
            ) : null}
            <Tooltip
              className={toolbarButtonClass}
              label={
                canSave
                  ? draftRevision > 0
                    ? "Save revision to archive"
                    : "Save to archive"
                  : "Load a revision from archive to save updates"
              }
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                loading={saving}
                disabled={!canSave}
                onClick={() => void handleSave()}
                aria-label="Save quotation"
              >
                {!saving && <Save className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                {saving ? "Saving…" : "Save"}
              </Button>
            </Tooltip>
            <Tooltip label="Start a new quotation" className={toolbarButtonClass}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={requestNewDraft}
                aria-label="Reset quotation"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden />
                New
              </Button>
            </Tooltip>
            <Tooltip label="Download PDF" className={toolbarButtonClass}>
              <Button
                type="button"
                size="sm"
                className="w-full"
                loading={exporting}
                onClick={() => void handleExportPdf()}
                aria-label="Export PDF"
              >
                {!exporting && <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                {exporting ? "Exporting…" : "PDF"}
              </Button>
            </Tooltip>
            <Tooltip
              label={
                publicQuotationUrl
                  ? "Copy online quotation link for client"
                  : "Save & copy online quotation link for client"
              }
              className={toolbarButtonClass}
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                loading={saving && !publicQuotationUrl}
                onClick={() => void handleCopyShareLink()}
                aria-label="Copy quotation link"
                data-testid="quotation-toolbar-copy-link"
              >
                {!(saving && !publicQuotationUrl) && (
                  <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                )}
                Link
              </Button>
            </Tooltip>
            <Tooltip
              label={
                whatsappUrl
                  ? publicQuotationUrl
                    ? "Open WhatsApp with casual message & online quotation link"
                    : "Open WhatsApp chat with pre-filled message (save first to include online link)"
                  : "Enter a valid client phone number to open WhatsApp"
              }
              className={toolbarButtonClass}
            >
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Send quotation on WhatsApp"
                  data-testid="quotation-toolbar-whatsapp"
                  className="btn-secondary !text-[11px] !min-h-9 !px-3 !py-2 inline-flex items-center justify-center gap-1.5 w-full border-emerald-500/35 hover:border-emerald-400/60"
                >
                  <MessageCircle
                    className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                    aria-hidden
                  />
                  WhatsApp
                </a>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled
                  className="w-full"
                  aria-label="Send quotation on WhatsApp"
                  data-testid="quotation-toolbar-whatsapp"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  WhatsApp
                </Button>
              )}
            </Tooltip>
          </PageToolbarActions>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-6 xl:gap-8 items-start">
        <div className="space-y-6">
          <QuotationArchive
            items={savedQuotations}
            activeId={savedId}
            onLoad={handleLoadSaved}
            onRevision={requestRevision}
            onFinalInvoice={handleFinalInvoiceFromArchive}
            onRequestDelete={setDeleteTarget}
            deletingId={deletingId}
          />

          <section className="border border-border bg-bg-secondary p-4 sm:p-5 space-y-4">
            <h2 className="text-[11px] uppercase tracking-label text-text-muted">
              Quote details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="quote-number">Quote no.</Label>
                <p
                  id="quote-number"
                  className="text-[15px] text-text-primary tracking-[0.03em] tabular-nums py-2"
                >
                  {draft.quoteNumber || nextBaseQuoteNumber}
                </p>
                {draftRevision > 0 ? (
                  <p className="text-[11px] text-text-muted mt-1">
                    Revision draft
                  </p>
                ) : (
                  <p className="text-[11px] text-text-muted mt-1">
                    Next base: {nextBaseQuoteNumber}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="currency">Currency</Label>
                <select
                  id="currency"
                  value={draft.currency || "IDR"}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  className="w-full h-9 mt-1 px-3 py-1.5 text-[13px] bg-bg-surface border border-border text-text-primary rounded-none focus:outline-none focus:border-border-hover min-h-[44px] sm:min-h-[36px]"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol}) · {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="quote-date">Date</Label>
                <Input
                  id="quote-date"
                  type="date"
                  value={draft.quoteDate}
                  onChange={(e) => updateDraft({ quoteDate: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="valid-until">Valid until</Label>
                <Input
                  id="valid-until"
                  type="date"
                  value={draft.validUntil}
                  onChange={(e) => updateDraft({ validUntil: e.target.value })}
                />
              </div>

              <div className="col-span-1 sm:col-span-2 pt-2 border-t border-border/70">
                <Label>Payment structure</Label>
                <div className="grid grid-cols-2 gap-2 mt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft({
                        paymentTerms: "split",
                        terms: isKnownDefaultQuotationTerms(draft.terms)
                          ? resolveDefaultQuotationTerms("split")
                          : draft.terms,
                      });
                    }}
                    className={cn(
                      "px-3 py-2 text-[12px] font-medium border text-center transition-colors rounded-sm",
                      (draft.paymentTerms || "split") === "split"
                        ? "border-text-primary bg-bg-elevated text-text-primary shadow-sm"
                        : "border-border bg-bg-primary text-text-muted hover:text-text-primary hover:border-border/80"
                    )}
                  >
                    50% DP to book
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft({
                        paymentTerms: "full",
                        terms: isKnownDefaultQuotationTerms(draft.terms)
                          ? resolveDefaultQuotationTerms("full")
                          : draft.terms,
                      });
                    }}
                    className={cn(
                      "px-3 py-2 text-[12px] font-medium border text-center transition-colors rounded-sm",
                      draft.paymentTerms === "full"
                        ? "border-text-primary bg-bg-elevated text-text-primary shadow-sm"
                        : "border-border bg-bg-primary text-text-muted hover:text-text-primary hover:border-border/80"
                    )}
                  >
                    Full payment on invoice
                  </button>
                </div>
                <p className="text-[11px] text-text-muted mt-1.5">
                  {draft.paymentTerms === "full"
                    ? "Full payment billed upon invoice delivery. No upfront booking deposit required."
                    : "Standard booking terms: 50% deposit required to secure date, 50% balance due no later than D-1 or on D-Day after the event."}
                </p>
              </div>

              <div className="col-span-1 sm:col-span-2 pt-2 border-t border-border/70">
                <Label className="mb-1.5 block">Services</Label>
                <ServiceTagSelector
                  value={draft.services || ["photography"]}
                  onChange={(services) => updateDraft({ services })}
                />
              </div>

              {draft.currency && draft.currency !== "IDR" ? (
                <div className="col-span-1 sm:col-span-2 border border-border bg-bg-surface p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-medium text-text-primary">
                        1 {draft.currency} ≈ {formatMoney(draft.exchangeRateToIdr || 1, "IDR")}
                      </span>
                      {draft.exchangeRateDate ? (
                        <span className="text-[10px] text-text-muted">
                          ({format(parseISO(draft.exchangeRateDate), "d MMM yyyy")})
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fetchLiveRate(draft.currency || "SGD")}
                        disabled={isFetchingRate}
                        className="text-[11px] text-text-secondary hover:text-text-primary inline-flex items-center gap-1 py-1 px-2 border border-border bg-bg-secondary transition-colors"
                      >
                        <RotateCcw className={`h-3 w-3 ${isFetchingRate ? "animate-spin" : ""}`} />
                        {isFetchingRate ? "Updating..." : "Refresh live rate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCustomRate((prev) => !prev)}
                        className="text-[11px] text-text-muted hover:text-text-primary underline transition-colors"
                      >
                        {isCustomRate ? "Hide custom rate" : "Edit rate"}
                      </button>
                    </div>
                  </div>
                  {isCustomRate ? (
                    <div className="pt-2 border-t border-border flex items-center gap-3">
                      <Label htmlFor="custom-exchange-rate" className="text-[11px] shrink-0">
                        Custom rate to IDR:
                      </Label>
                      <Input
                        id="custom-exchange-rate"
                        type="number"
                        step="any"
                        value={draft.exchangeRateToIdr || ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          updateDraft({
                            exchangeRateToIdr: Number.isFinite(val) && val > 0 ? val : 0,
                          });
                        }}
                        className="max-w-[160px] h-8 text-[12px]"
                        placeholder="e.g. 14150"
                      />
                    </div>
                  ) : null}
                  <p className="text-[11px] text-text-muted tabular-nums">
                    Est. studio accounting equivalent: ≈ {formatMoney(Math.round(quotationTotal * (draft.exchangeRateToIdr || 1)), "IDR")}
                  </p>
                </div>
              ) : null}
            </div>
          </section>

          <section className="border border-border bg-bg-secondary p-4 sm:p-5 space-y-4">
            <h2 className="text-[11px] uppercase tracking-label text-text-muted">
              Client & event
            </h2>
            <ClientEventTools onApply={updateDraft} />
            <div>
              <p className="text-[10px] uppercase tracking-label text-text-muted mb-3">
                Client
              </p>
            </div>
            <ClientNameInput
              id="client-name"
              label="Name"
              value={draft.clientName}
              onChange={(value) => updateDraft({ clientName: value })}
              placeholder="Andrew & Katherine"
            />
            <div>
              <Label htmlFor="client-phone">Phone / WhatsApp</Label>
              <div className="flex items-stretch gap-2">
                <div className="flex-1 min-w-0">
                  <Input
                    id="client-phone"
                    type="tel"
                    value={draft.clientPhone}
                    onChange={(e) =>
                      updateDraft({ clientPhone: e.target.value })
                    }
                    placeholder="+62 812 3456 7890"
                  />
                </div>
                {whatsappUrl ? (
                  <Tooltip label="Open WhatsApp chat without saving contact">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Chat client on WhatsApp"
                      data-testid="quotation-phone-whatsapp"
                      className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] sm:min-h-[36px] border border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400/50 text-[11px] uppercase tracking-label transition-colors shrink-0"
                    >
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>WhatsApp</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" aria-hidden />
                    </a>
                  </Tooltip>
                ) : null}
              </div>
              {normalizedClientPhone ? (
                <p className="mt-1.5 text-[11px] text-text-muted tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    Ready:{" "}
                    <span className="text-text-secondary">
                      wa.me/{normalizedClientPhone}
                    </span>
                  </span>
                  <span>·</span>
                  {publicQuotationUrl ? (
                    <>
                      <span className="text-emerald-300/90">
                        includes online link
                      </span>
                      <a
                        href={publicQuotationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="quotation-preview-public-link"
                        className="text-text-secondary hover:text-text-primary underline underline-offset-2"
                      >
                        Preview
                      </a>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave()}
                      className="text-text-secondary hover:text-text-primary underline underline-offset-2 disabled:opacity-50"
                    >
                      Save to attach online link
                    </button>
                  )}
                </p>
              ) : draft.clientPhone.trim() ? (
                <p className="mt-1.5 text-[11px] text-amber-300/90">
                  Enter a valid phone number (e.g. +62 812 3456 7890 or 0812…) to enable WhatsApp.
                </p>
              ) : (
                <p className="mt-1.5 text-[11px] text-text-muted">
                  Enter +62 or 08… to open a wa.me chat directly without saving the contact.
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="client-social">Social</Label>
              <Input
                id="client-social"
                value={draft.clientSocial}
                onChange={(e) =>
                  updateDraft({ clientSocial: e.target.value })
                }
                placeholder="@username / IG, WA, dll."
              />
            </div>
            <div className="pt-2 border-t border-border/70">
              <p className="text-[10px] uppercase tracking-label text-text-muted mb-3">
                Event
              </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="event-name">Event name</Label>
                <Input
                  id="event-name"
                  value={draft.projectTitle}
                  onChange={(e) =>
                    updateDraft({ projectTitle: e.target.value })
                  }
                  placeholder="Andrew & Katherine Wedding"
                />
              </div>
              <div>
                <Label htmlFor="event-date">Event date</Label>
                <Input
                  id="event-date"
                  type="date"
                  value={draft.eventDate}
                  onChange={(e) => updateDraft({ eventDate: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="event-duration">Duration</Label>
                <Input
                  id="event-duration"
                  value={draft.eventDuration}
                  onChange={(e) =>
                    updateDraft({ eventDuration: e.target.value })
                  }
                  placeholder="8 hours / Full day"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="event-location">Location</Label>
                <Input
                  id="event-location"
                  value={draft.eventLocation}
                  onChange={(e) =>
                    updateDraft({ eventLocation: e.target.value })
                  }
                  placeholder="Hotel Mulia, Jakarta"
                />
              </div>
            </div>
            {FEATURES.calendar ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {canAddToCalendar ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setCalendarModalOpen(true)}
                    >
                      <CalendarPlus className="h-3.5 w-3.5 mr-1.5" aria-hidden />
                      {addedCalendarEvent
                        ? "Add another to calendar"
                        : "Add to calendar"}
                    </Button>
                    {addedCalendarEvent ? (
                      <Link
                        href={`/dashboard/calendar?event=${encodeURIComponent(
                          addedCalendarEvent.id
                        )}`}
                        className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-label text-status-delivered hover:underline underline-offset-2 transition-colors"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>Added · View in schedule</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden />
                      </Link>
                    ) : null}
                  </>
                ) : (
                  <p className="text-[12px] text-text-muted leading-relaxed">
                    Add event name and date to add this shoot to your calendar.
                  </p>
                )}
              </div>
            ) : null}
            </div>
          </section>

          <section className="border border-border bg-bg-secondary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[11px] uppercase tracking-label text-text-muted">
                  Deliverables
                </h2>
                <p className="text-[12px] text-text-muted mt-1">
                  Define what the client receives before pricing.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addDeliverable}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" aria-hidden />
                Add item
              </Button>
            </div>

            <div className="space-y-3">
              {draft.deliverables.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2 border border-border/70 p-3 bg-bg-primary/30"
                >
                  <div className="flex-1 min-w-0">
                    <Label htmlFor={`deliverable-${item.id}`} className="sr-only">
                      Deliverable {index + 1}
                    </Label>
                    <Input
                      id={`deliverable-${item.id}`}
                      value={item.description}
                      onChange={(e) =>
                        updateDeliverable(item.id, {
                          description: e.target.value,
                        })
                      }
                      placeholder="400+ edited high-resolution images"
                    />
                  </div>
                  <Tooltip label="Remove deliverable">
                    <IconButton
                      onClick={() => removeDeliverable(item.id)}
                      label={`Remove deliverable ${index + 1}`}
                      className="mt-1 hover:text-status-editing"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </IconButton>
                  </Tooltip>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-border bg-bg-secondary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[11px] uppercase tracking-label text-text-muted">
                Line items
              </h2>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addLineItem}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" aria-hidden />
                Add row
              </Button>
            </div>

            {activePrices.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {activePrices.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addFromPriceList(item)}
                    className="text-[10px] uppercase tracking-label border border-border px-2.5 py-1.5 text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
                  >
                    + {item.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-text-muted">
                No active price list items.
                {FEATURES.pricing ? (
                  <>
                    {" "}
                    <Link
                      href="/dashboard/pricing"
                      className="text-text-secondary hover:text-text-primary underline"
                    >
                      Add services
                    </Link>{" "}
                    to insert them quickly.
                  </>
                ) : (
                  " Add services in the price list to insert them quickly."
                )}
              </p>
            )}

            <div className="space-y-4">
              {draft.lineItems.map((item, index) => (
                <div
                  key={item.id}
                  className="border border-border/70 p-3 space-y-3 bg-bg-primary/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-label text-text-muted">
                      Item {index + 1}
                    </span>
                    <Tooltip label="Remove item">
                      <IconButton
                        onClick={() => removeLineItem(item.id)}
                        label={`Remove item ${index + 1}`}
                        className="hover:text-status-editing"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div>
                    <Label htmlFor={`desc-${item.id}`}>Description</Label>
                    <Input
                      id={`desc-${item.id}`}
                      value={item.description}
                      onChange={(e) =>
                        updateLineItem(item.id, { description: e.target.value })
                      }
                      placeholder="Wedding photography, full day coverage"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor={`qty-${item.id}`}>Qty</Label>
                      <Input
                        id={`qty-${item.id}`}
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) =>
                          updateLineItem(item.id, {
                            qty: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor={`rate-${item.id}`}>
                        Rate ({draft.currency || "IDR"})
                      </Label>
                      <Input
                        id={`rate-${item.id}`}
                        value={
                          item.unitPrice > 0 ? String(item.unitPrice) : ""
                        }
                        onChange={(e) => {
                          const parsed = parseMoneyInput(e.target.value);
                          updateLineItem(item.id, {
                            unitPrice: parsed ?? 0,
                          });
                        }}
                        placeholder={draft.currency === "IDR" || !draft.currency ? "15000000" : "1500"}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-border bg-bg-secondary p-4 sm:p-5 space-y-4">
            <h2 className="text-[11px] uppercase tracking-label text-text-muted">
              Notes
            </h2>
            <textarea
              value={draft.notes}
              onChange={(e) => updateDraft({ notes: e.target.value })}
              rows={3}
              placeholder="Optional scope details or personal message…"
              className="input-dark w-full min-h-[88px] resize-y"
            />
          </section>

          <section className="border border-border bg-bg-secondary p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[11px] uppercase tracking-label text-text-muted">
                  Terms
                </h2>
                <span className="text-[10px] text-text-muted">
                  ({draft.paymentTerms === "full" ? "Full payment" : "50% DP"})
                </span>
              </div>
              <div className="flex items-center gap-3">
                {draft.terms.trim() !==
                resolveDefaultQuotationTerms(draft.paymentTerms || "split") ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft({
                        terms: resolveDefaultQuotationTerms(
                          draft.paymentTerms || "split"
                        ),
                      })
                    }
                    className="text-[11px] text-text-secondary hover:text-text-primary underline underline-offset-2 transition-colors"
                  >
                    Reset to default
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (editingTerms) {
                      setEditingTerms(false);
                    } else {
                      setEditingTerms(true);
                      requestAnimationFrame(() => {
                        termsTextareaRef.current?.focus();
                      });
                    }
                  }}
                  aria-label={editingTerms ? "Done editing terms" : "Edit terms"}
                  data-testid="quotation-terms-edit-toggle"
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-1 text-[10px] uppercase tracking-label border transition-colors",
                    editingTerms
                      ? "border-text-primary bg-text-primary text-bg-primary font-medium"
                      : "border-border bg-bg-primary/40 text-text-secondary hover:text-text-primary hover:border-border-hover"
                  )}
                >
                  {editingTerms ? (
                    <>
                      <Check className="h-3 w-3 shrink-0" aria-hidden />
                      Done
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3 shrink-0" aria-hidden />
                      Edit
                    </>
                  )}
                </button>
              </div>
            </div>
            <textarea
              ref={termsTextareaRef}
              value={draft.terms}
              readOnly={!editingTerms}
              aria-readonly={!editingTerms}
              onChange={(e) => {
                if (editingTerms) {
                  updateDraft({ terms: e.target.value });
                }
              }}
              rows={6}
              className={cn(
                "input-dark w-full min-h-[140px] text-[13px] leading-relaxed transition-colors",
                editingTerms
                  ? "resize-y"
                  : "resize-none bg-bg-primary/40 text-text-secondary cursor-default focus:border-border"
              )}
            />
          </section>
        </div>

        <div className="xl:sticky xl:top-[4.75rem] xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto overflow-x-auto -mx-1 px-1">
          <div className="flex items-baseline justify-between gap-3 mb-3">
            <p className="text-[10px] uppercase tracking-label text-text-muted">
              Preview
            </p>
            <p className="text-[10px] uppercase tracking-label text-text-muted">
              A4 · 210 × 297 mm
            </p>
          </div>
          {/* 1:1 High-Resolution Offscreen Export Target (mounted strictly during PDF export) */}
          {exporting ? (
            <div
              aria-hidden="true"
              style={{
                position: "fixed",
                left: "-9999px",
                top: 0,
                pointerEvents: "none",
              }}
            >
              <QuotationPreview ref={pdfExportRef} draft={draft} />
            </div>
          ) : null}
          <QuotationPageFrame>
            <QuotationPreview draft={deferredDraft} />
          </QuotationPageFrame>
        </div>
      </div>
      {canSave || exporting || activeSavedQuote || whatsappUrl ? (
        <div className="lg:hidden sticky bottom-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom))] -mx-4 sm:-mx-6 mt-8 border-t border-border bg-bg-primary/95 backdrop-blur px-4 sm:px-6 py-2.5 flex gap-2 z-30">
          {activeSavedQuote?.project_id ? (
            <Link
              href={`/dashboard/${activeSavedQuote.project_id}`}
              className="btn-primary !text-[12px] flex-1 !min-h-[44px] inline-flex items-center justify-center gap-1.5 font-medium"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              Workspace →
            </Link>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1 !min-h-[44px]"
            loading={exporting}
            onClick={() => void handleExportPdf()}
            aria-label="Export PDF"
          >
            {!exporting && <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            {exporting ? "Exporting…" : "PDF"}
          </Button>
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Send quotation on WhatsApp"
              className="btn-secondary !text-[12px] !min-h-[44px] !px-3 inline-flex items-center justify-center gap-1.5 shrink-0 border-emerald-500/35"
            >
              <MessageCircle
                className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                aria-hidden
              />
              WA
            </a>
          ) : null}
          {canSave ? (
            <Button
              type="button"
              size="sm"
              className="flex-1 !min-h-[44px]"
              loading={saving}
              disabled={!canSave}
              onClick={() => void handleSave()}
              aria-label="Save quotation"
            >
              {!saving && <Save className="h-3.5 w-3.5 shrink-0" aria-hidden />}
              {saving ? "Saving…" : "Save"}
            </Button>
          ) : null}
        </div>
      ) : null}
      {calendarModalOpen ? (
        <EventFormModal
          open={calendarModalOpen}
          projects={[]}
          prefill={calendarPrefill}
          saving={savingCalendarEvent}
          onSave={(payload) => void handleSaveCalendarEvent(payload)}
          onClose={() => !savingCalendarEvent && setCalendarModalOpen(false)}
        />
      ) : null}
      </div>

      <PrivacyLockedOverlay
        titleId="quotation-lock-title"
        title="Quotation locked"
        description="Enter your privacy PIN to view and manage quotations."
        unlockTitle="Unlock quotations"
        unlockDescription="Enter your privacy PIN to view and manage quotations."
      />
    </DashboardMain>
  );
}
