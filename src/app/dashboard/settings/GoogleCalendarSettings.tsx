"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ConnectGoogleCalendarButton } from "@/components/calendar/ConnectGoogleCalendarButton";
import { consumeGoogleOAuthReturnPath } from "@/lib/calendar/openGoogleOAuthConnect";

export function GoogleCalendarSettings({
  isConnected: initialConnected,
  isOAuthConfigured,
}: {
  isConnected: boolean;
  isOAuthConfigured: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isConnected, setIsConnected] = useState(initialConnected);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    setIsConnected(initialConnected);
  }, [initialConnected]);

  const finishOAuthFlow = useCallback(
    (message: { type: "success" } | { type: "error"; text: string }) => {
      if (message.type === "success") {
        setIsConnected(true);
        toast.success("Google account connected");
      } else {
        toast.error(message.text);
      }

      if (window.opener && !window.opener.closed) {
        if (message.type === "success") {
          window.opener.location.reload();
        } else {
          window.opener.focus();
        }
        window.close();
        return;
      }

      const returnTo = consumeGoogleOAuthReturnPath();
      if (message.type === "success" && returnTo && returnTo !== "/dashboard/settings") {
        router.replace(returnTo);
        router.refresh();
        return;
      }

      router.replace("/dashboard/settings");
      if (message.type === "success") {
        router.refresh();
      }
    },
    [router]
  );

  useEffect(() => {
    if (searchParams.get("connected") === "true") {
      finishOAuthFlow({ type: "success" });
      return;
    }

    const err = searchParams.get("error");
    if (err) {
      finishOAuthFlow({ type: "error", text: decodeURIComponent(err) });
    }
  }, [finishOAuthFlow, searchParams]);

  return (
    <section className="border border-border bg-bg-secondary p-6">
      <h2 className="text-[11px] uppercase tracking-label text-text-muted mb-4">
        Google Account (Calendar &amp; Drive)
      </h2>
      {isConnected ? (
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-label text-status-delivered flex items-center gap-2">
            <span className="inline-block h-[6px] w-[6px] rounded-full bg-status-delivered" />
            Connected
          </p>
          <p className="text-[12px] text-text-muted leading-relaxed">
            Calendar shoot sync and Google Drive storage sync are authorized.
          </p>
          <Button
            type="button"
            variant="secondary"
            loading={disconnecting}
            disabled={disconnecting}
            className="w-full sm:w-auto"
            onClick={handleDisconnect}
          >
            {disconnecting ? "Disconnecting…" : "Disconnect"}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-[13px] text-text-secondary leading-relaxed">
            Connect your Google account to sync shoot dates to Calendar and sync photo proofs/finals with Google Drive.
          </p>
          {!isOAuthConfigured ? (
            <p className="text-[13px] text-status-cancelled">
              Google OAuth is not configured on this deployment. Add{" "}
              <code className="text-[12px]">GOOGLE_CLIENT_ID</code> and{" "}
              <code className="text-[12px]">GOOGLE_CLIENT_SECRET</code> to your
              environment (and on Vercel for production), then restart the app.
            </p>
          ) : null}
          <ConnectGoogleCalendarButton
            isOAuthConfigured={isOAuthConfigured}
            variant="primary"
            size="default"
            fullWidth
            className="sm:w-auto"
          >
            Connect Google Account
          </ConnectGoogleCalendarButton>
        </div>
      )}
    </section>
  );

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/calendar/settings", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Failed to disconnect");
        return;
      }
      setIsConnected(false);
      toast.success("Google account disconnected");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to disconnect"
      );
    } finally {
      setDisconnecting(false);
    }
  }
}
