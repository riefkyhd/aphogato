"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  KeyRound,
  RefreshCw,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { WidgetSummaryPayload } from "@/lib/widget/buildSummary";
import {
  buildScriptableWidgetCode,
  KWGT_JSON_PATHS,
} from "@/lib/widget/templates";
import type { WidgetTokenMetadata } from "@/lib/widget/token";
import { cn } from "@/lib/utils";

type PlatformTab = "ios" | "android";
type ConfirmMode = "rotate" | "revoke" | null;
type BusyAction = "generate" | "rotate" | "revoke" | null;

function formatTimestamp(iso: string | null): string {
  if (!iso) return "Never used yet";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error(`Failed to copy ${label.toLowerCase()}`);
  }
}

export function MobileWidgetSettings({
  baseUrl,
  initialToken,
  initialMigrationPending,
}: {
  baseUrl: string;
  initialToken: WidgetTokenMetadata | null;
  initialMigrationPending: boolean;
}) {
  const cleanBaseUrl = useMemo(() => baseUrl.replace(/\/+$/, ""), [baseUrl]);
  const endpointUrl = `${cleanBaseUrl}/api/widget/summary`;
  const scriptCode = useMemo(
    () => buildScriptableWidgetCode(cleanBaseUrl),
    [cleanBaseUrl]
  );

  const [token, setToken] = useState<WidgetTokenMetadata | null>(initialToken);
  const [migrationPending, setMigrationPending] = useState(
    initialMigrationPending
  );
  const [revealedPlaintext, setRevealedPlaintext] = useState<string | null>(
    null
  );
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [confirmMode, setConfirmMode] = useState<ConfirmMode>(null);
  const [platformTab, setPlatformTab] = useState<PlatformTab>("ios");
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<WidgetSummaryPayload | null>(
    null
  );

  function markCopied(key: string) {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1800);
  }

  async function createOrRotateToken(mode: "generate" | "rotate") {
    setBusyAction(mode);
    try {
      const res = await fetch("/api/settings/widget-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "Phone Widget" }),
      });
      const json = (await res.json()) as {
        token?: WidgetTokenMetadata;
        plaintext?: string;
        error?: string;
      };
      if (!res.ok || !json.token || !json.plaintext) {
        if (res.status === 503) setMigrationPending(true);
        toast.error(json.error ?? "Failed to create widget token");
        return;
      }
      setMigrationPending(false);
      setToken(json.token);
      setRevealedPlaintext(json.plaintext);
      setConfirmMode(null);
      toast.success(
        mode === "rotate" ? "Widget token rotated" : "Widget token generated"
      );
    } catch {
      toast.error("Failed to create widget token");
    } finally {
      setBusyAction(null);
    }
  }

  async function revokeToken() {
    setBusyAction("revoke");
    try {
      const res = await fetch("/api/settings/widget-token", {
        method: "DELETE",
      });
      const json = (await res.json()) as { revoked?: boolean; error?: string };
      if (!res.ok) {
        if (res.status === 503) setMigrationPending(true);
        toast.error(json.error ?? "Failed to revoke widget token");
        return;
      }
      setToken(null);
      setRevealedPlaintext(null);
      setConfirmMode(null);
      toast.success("Widget token revoked");
    } catch {
      toast.error("Failed to revoke widget token");
    } finally {
      setBusyAction(null);
    }
  }

  function handleDownloadScript() {
    try {
      const blob = new Blob([scriptCode], { type: "text/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "aphogato-widget.js";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success("Downloaded aphogato-widget.js");
    } catch {
      toast.error("Failed to download Scriptable file");
    }
  }

  async function loadPreview(forceOpen = false) {
    if (!forceOpen && previewOpen && previewData) {
      setPreviewOpen(false);
      return;
    }
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      if (revealedPlaintext) {
        const directRes = await fetch("/api/widget/summary", {
          headers: { Authorization: `Bearer ${revealedPlaintext}` },
          cache: "no-store",
        });
        if (directRes.ok) {
          const payload = (await directRes.json()) as WidgetSummaryPayload;
          setPreviewData(payload);
          return;
        }
      }

      const res = await fetch("/api/settings/widget-token?preview=1", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        preview?: WidgetSummaryPayload;
        error?: string;
      };
      if (!res.ok || !json.preview) {
        toast.error(json.error ?? "Failed to load widget preview");
        return;
      }
      setPreviewData(json.preview);
    } catch {
      toast.error("Failed to load widget preview");
    } finally {
      setPreviewLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="mobile-widget-heading"
      className="border border-border bg-bg-secondary p-5 sm:p-6"
    >
      <ConfirmDialog
        open={confirmMode !== null}
        title={
          confirmMode === "revoke"
            ? "Revoke widget token"
            : "Rotate widget token"
        }
        description={
          confirmMode === "revoke"
            ? "Any phone widget currently using this token will stop refreshing immediately."
            : "Rotating issues a fresh token and immediately invalidates the old token on your phone."
        }
        confirmLabel={confirmMode === "revoke" ? "Revoke token" : "Rotate token"}
        destructive={confirmMode === "revoke"}
        confirming={busyAction === "rotate" || busyAction === "revoke"}
        onClose={() => {
          if (!busyAction) setConfirmMode(null);
        }}
        onConfirm={() => {
          if (confirmMode === "revoke") {
            void revokeToken();
          } else if (confirmMode === "rotate") {
            void createOrRotateToken("rotate");
          }
        }}
      />

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2
            id="mobile-widget-heading"
            className="text-[11px] uppercase tracking-label text-text-muted flex items-center gap-2"
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden />
            Mobile Home Screen Widget
          </h2>
          <p className="mt-2 text-[13px] text-text-secondary leading-relaxed max-w-2xl">
            Show today&apos;s shoot, next countdown, and active editing queue on
            your iPhone or Android home screen. No financial amounts are ever
            exposed to the widget endpoint.
          </p>
        </div>
      </div>

      {/* Token Status Card */}
      <div className="border border-border bg-[#141414] p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-label text-text-muted">
              Widget API Token
            </p>
            {migrationPending ? (
              <p className="text-[13px] text-amber-300">
                Database setup pending: apply{" "}
                <code className="font-mono text-[12px]">
                  0035_widget_tokens.sql
                </code>{" "}
                in Supabase SQL Editor first.
              </p>
            ) : token ? (
              <div className="space-y-1">
                <p className="text-[13px] text-text-primary flex items-center gap-2">
                  <span
                    className="inline-block h-[6px] w-[6px] rounded-full bg-emerald-400"
                    aria-hidden
                  />
                  <span>Active:</span>
                  <code className="font-mono text-[12px] text-text-primary bg-[#0A0A0A] border border-[#262626] px-2 py-0.5">
                    {token.token_prefix}...
                  </code>
                </p>
                <p className="text-[12px] text-text-muted">
                  Last used: {formatTimestamp(token.last_used_at)}
                </p>
              </div>
            ) : (
              <p className="text-[13px] text-text-secondary">
                Not configured. Generate a revocable token to connect your
                phone widget.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!token ? (
              <Button
                type="button"
                className="w-full sm:w-auto min-h-[44px]"
                loading={busyAction === "generate"}
                disabled={busyAction !== null}
                onClick={() => void createOrRotateToken("generate")}
              >
                <KeyRound className="h-3.5 w-3.5 mr-2" aria-hidden />
                Generate Token
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1 sm:flex-none min-h-[44px]"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmMode("rotate")}
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-2" aria-hidden />
                  Rotate Token
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1 sm:flex-none min-h-[44px] !text-status-editing hover:!border-status-editing/60"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmMode("revoke")}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2" aria-hidden />
                  Revoke
                </Button>
              </>
            )}
          </div>
        </div>

        {/* One-time Plaintext Reveal Banner */}
        {revealedPlaintext ? (
          <div
            role="status"
            className="border border-amber-500/40 bg-[#0A0A0A] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-amber-300 font-medium">
                Copy this token now. For security, it will not be shown again.
              </p>
              <button
                type="button"
                onClick={() => setRevealedPlaintext(null)}
                className="text-[11px] uppercase tracking-label text-text-muted hover:text-text-primary min-h-[36px] px-2"
              >
                Dismiss
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <code className="flex-1 overflow-x-auto font-mono text-[12px] text-text-primary bg-[#141414] border border-[#262626] px-3 py-2.5 select-all">
                {revealedPlaintext}
              </code>
              <Button
                type="button"
                className="w-full sm:w-auto min-h-[44px] shrink-0"
                onClick={() => {
                  void copyText(revealedPlaintext, "Widget token");
                  markCopied("token");
                }}
              >
                {copiedKey === "token" ? (
                  <Check className="h-3.5 w-3.5 mr-2" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5 mr-2" aria-hidden />
                )}
                Copy Token
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Platform Setup Tabs */}
      <div className="mt-5">
        <div
          role="tablist"
          aria-label="Mobile widget platforms"
          className="flex items-center gap-5 border-b border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={platformTab === "ios"}
            onClick={() => setPlatformTab("ios")}
            className={cn(
              "inline-flex items-center min-h-[44px] py-2 text-[11px] uppercase tracking-label whitespace-nowrap border-b-2 -mb-px transition-colors",
              platformTab === "ios"
                ? "border-text-primary text-text-primary font-medium"
                : "border-transparent text-text-muted hover:text-text-primary"
            )}
          >
            iOS (Scriptable)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={platformTab === "android"}
            onClick={() => setPlatformTab("android")}
            className={cn(
              "inline-flex items-center min-h-[44px] py-2 text-[11px] uppercase tracking-label whitespace-nowrap border-b-2 -mb-px transition-colors",
              platformTab === "android"
                ? "border-text-primary text-text-primary font-medium"
                : "border-transparent text-text-muted hover:text-text-primary"
            )}
          >
            Android (KWGT)
          </button>
        </div>

        {platformTab === "ios" ? (
          <div
            role="tabpanel"
            aria-label="iOS Scriptable setup"
            className="pt-4 space-y-4"
          >
            <ol className="space-y-2 text-[13px] text-text-secondary list-decimal list-inside leading-relaxed">
              <li>
                Install the free{" "}
                <span className="text-text-primary">Scriptable</span> app on
                iOS, create a new script, and paste or import the template below.
              </li>
              <li>
                Tap <span className="text-text-primary">Run</span> once inside
                Scriptable and paste your widget token when prompted. It saves
                safely into iOS Keychain (never in script text).
              </li>
              <li>
                Long-press your iPhone Home Screen, add a Scriptable widget
                (Small, Medium, or Large), and select this script.
              </li>
            </ol>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                className="w-full sm:w-auto min-h-[44px]"
                onClick={() => {
                  void copyText(scriptCode, "Scriptable widget script");
                  markCopied("script");
                }}
              >
                {copiedKey === "script" ? (
                  <Check className="h-3.5 w-3.5 mr-2" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5 mr-2" aria-hidden />
                )}
                Copy Script
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto min-h-[44px]"
                onClick={handleDownloadScript}
              >
                <Download className="h-3.5 w-3.5 mr-2" aria-hidden />
                Download .js
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto min-h-[44px]"
                onClick={() => setShowScriptCode((prev) => !prev)}
              >
                <Code2 className="h-3.5 w-3.5 mr-2" aria-hidden />
                {showScriptCode ? "Hide script" : "Inspect script"}
              </Button>
            </div>

            {showScriptCode ? (
              <pre className="max-h-72 overflow-auto border border-[#262626] bg-[#0A0A0A] p-3 text-[11px] leading-relaxed font-mono text-text-secondary">
                {scriptCode}
              </pre>
            ) : null}
          </div>
        ) : (
          <div
            role="tabpanel"
            aria-label="Android KWGT setup"
            className="pt-4 space-y-4"
          >
            <div className="space-y-3">
              <div>
                <p className="text-[11px] uppercase tracking-label text-text-muted mb-1.5">
                  Endpoint URL (GET)
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <code className="flex-1 overflow-x-auto font-mono text-[12px] text-text-primary bg-[#0A0A0A] border border-[#262626] px-3 py-2.5">
                    {endpointUrl}
                  </code>
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full sm:w-auto min-h-[44px] shrink-0"
                    onClick={() => {
                      void copyText(endpointUrl, "Endpoint URL");
                      markCopied("endpoint");
                    }}
                  >
                    {copiedKey === "endpoint" ? (
                      <Check className="h-3.5 w-3.5 mr-2" aria-hidden />
                    ) : (
                      <Copy className="h-3.5 w-3.5 mr-2" aria-hidden />
                    )}
                    Copy Endpoint
                  </Button>
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-label text-text-muted mb-1.5">
                  Authorization Header
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <code className="flex-1 overflow-x-auto font-mono text-[12px] text-text-primary bg-[#0A0A0A] border border-[#262626] px-3 py-2.5">
                    Authorization: Bearer{" "}
                    {revealedPlaintext ?? "<your-widget-token>"}
                  </code>
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full sm:w-auto min-h-[44px] shrink-0"
                    onClick={() => {
                      void copyText(
                        `Authorization: Bearer ${
                          revealedPlaintext ?? "<your-widget-token>"
                        }`,
                        "Authorization header"
                      );
                      markCopied("header");
                    }}
                  >
                    {copiedKey === "header" ? (
                      <Check className="h-3.5 w-3.5 mr-2" aria-hidden />
                    ) : (
                      <Copy className="h-3.5 w-3.5 mr-2" aria-hidden />
                    )}
                    Copy Header
                  </Button>
                </div>
              </div>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-label text-text-muted mb-2">
                KWGT JSON Path Cheat Sheet
              </p>
              <div className="divide-y divide-border border border-border bg-[#0A0A0A]">
                {KWGT_JSON_PATHS.map((entry) => (
                  <div
                    key={entry.path}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] text-text-primary">
                        {entry.label}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        {entry.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(entry.path, entry.label)}
                      className="inline-flex items-center justify-between sm:justify-end gap-2 font-mono text-[11px] text-text-secondary hover:text-text-primary min-h-[44px] sm:min-h-[32px] px-2.5 border border-[#262626] bg-[#141414] shrink-0"
                    >
                      <span>{entry.path}</span>
                      <Copy className="h-3 w-3 opacity-70" aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Payload Preview Toggle */}
      <div className="mt-5 pt-4 border-t border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto min-h-[44px]"
            loading={previewLoading}
            onClick={() => void loadPreview(false)}
          >
            <Eye className="h-3.5 w-3.5 mr-2" aria-hidden />
            {previewOpen ? "Hide Live Payload Preview" : "Live Payload Preview"}
          </Button>
          {previewOpen ? (
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto min-h-[44px]"
              loading={previewLoading}
              onClick={() => void loadPreview(true)}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-2" aria-hidden />
              Refresh Preview
            </Button>
          ) : null}
        </div>

        {previewOpen && previewData ? (
          <pre className="max-h-80 overflow-auto border border-[#262626] bg-[#0A0A0A] p-3 text-[11px] leading-relaxed font-mono text-text-secondary">
            {JSON.stringify(previewData, null, 2)}
          </pre>
        ) : null}
      </div>
    </section>
  );
}
