"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FEATURES } from "@/lib/features";
import { cn } from "@/lib/utils";

export function ProjectsViewToggle() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (!FEATURES.projectPipeline) return null;

  const isPipeline =
    searchParams.get("view") === "pipeline" ||
    pathname === "/dashboard/galleries/board" ||
    pathname === "/dashboard/board";

  return (
    <div
      role="navigation"
      aria-label="Projects view"
      className="flex items-center gap-5 border-b border-border overflow-x-auto no-scrollbar"
    >
      <Link
        href="/dashboard/galleries"
        aria-current={!isPipeline ? "page" : undefined}
        className={cn(
          "inline-flex items-center min-h-[40px] py-2 text-[11px] uppercase tracking-label whitespace-nowrap border-b-2 -mb-px transition-all active:scale-[0.98] shrink-0",
          !isPipeline
            ? "border-text-primary text-text-primary font-medium"
            : "border-transparent text-text-muted hover:text-text-primary"
        )}
      >
        Grid
      </Link>
      <Link
        href="/dashboard/galleries?view=pipeline"
        aria-current={isPipeline ? "page" : undefined}
        className={cn(
          "inline-flex items-center min-h-[40px] py-2 text-[11px] uppercase tracking-label whitespace-nowrap border-b-2 -mb-px transition-all active:scale-[0.98] shrink-0",
          isPipeline
            ? "border-text-primary text-text-primary font-medium"
            : "border-transparent text-text-muted hover:text-text-primary"
        )}
      >
        Pipeline
      </Link>
    </div>
  );
}
