"use client";

import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

export function SignOutButton({
  collapsed = false,
  showIcon = false,
  className,
  onClick,
}: {
  collapsed?: boolean;
  showIcon?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const router = useRouter();
  const supabase = createBrowserSupabase();
  const [signingOut, setSigningOut] = useState(false);

  async function handle() {
    onClick?.();
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handle}
      disabled={signingOut}
      aria-busy={signingOut}
      aria-label={signingOut ? "Signing out" : "Sign out"}
      className={cn(
        "inline-flex items-center gap-2.5 text-[12px] uppercase tracking-label text-text-secondary hover:text-text-primary transition-colors disabled:opacity-60",
        className
      )}
    >
      {signingOut ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
      ) : showIcon ? (
        <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
      ) : null}
      {!collapsed ? (
        <span>{signingOut ? "Signing out…" : "Sign out"}</span>
      ) : null}
    </button>
  );
}
