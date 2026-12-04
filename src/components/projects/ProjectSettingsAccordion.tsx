"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { ChevronDown, ChevronRight, Settings } from "lucide-react";
import { Skeleton } from "@/components/loading/Skeleton";
import type {
  CloudinaryAccountPublic,
  CloudinaryAccountUsagePublic,
} from "@/lib/cloudinary/types";
import type { Photo, Project } from "@/lib/types";

const ProjectSettingsAccordionBody = dynamic(
  () =>
    import("@/components/projects/ProjectSettingsAccordionBody").then(
      (m) => m.ProjectSettingsAccordionBody
    ),
  {
    ssr: false,
    loading: () => (
      <div className="border-t border-border px-4 sm:px-5 py-6 space-y-4 bg-bg-primary/20">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-2/3" />
      </div>
    ),
  }
);

export function ProjectSettingsAccordion({
  project,
  photos,
  clientSelectedCount,
  clientOverLimit,
  cloudinaryAccount,
  cloudinaryUsage,
  cloudinaryUsageLoading,
  imageKitProject,
  onProjectUpdated,
  onPhotosUpdated,
  onFolderRenamed,
  onRequestDelete,
  onOpenChange,
}: {
  project: Project;
  photos: Photo[];
  clientSelectedCount: number;
  clientOverLimit: boolean;
  cloudinaryAccount: CloudinaryAccountPublic | null;
  cloudinaryUsage: CloudinaryAccountUsagePublic | null;
  cloudinaryUsageLoading: boolean;
  imageKitProject: boolean;
  onProjectUpdated: (next: Project) => void;
  onPhotosUpdated?: (photos: Photo[]) => void;
  onFolderRenamed?: () => void;
  onRequestDelete: () => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-border bg-bg-secondary transition-colors">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            onOpenChange?.(next);
            return next;
          });
        }}
        className="w-full px-4 sm:px-5 py-4 flex items-center justify-between text-left hover:bg-bg-primary/30 transition-colors"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Settings className="h-4 w-4 text-text-muted shrink-0" aria-hidden />
          <div className="min-w-0">
            <h3 className="text-[12px] uppercase tracking-label font-medium text-text-primary">
              Advanced &amp; Storage Settings
            </h3>
            <p className="text-[11px] text-text-muted truncate mt-0.5">
              Storage backend, selection limits, Google Drive folder, face search, and deletion
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <span className="text-[11px] text-text-muted hidden sm:inline uppercase tracking-label">
            {open ? "Collapse" : "Expand"}
          </span>
          {open ? (
            <ChevronDown className="h-4 w-4 text-text-muted" aria-hidden />
          ) : (
            <ChevronRight className="h-4 w-4 text-text-muted" aria-hidden />
          )}
        </div>
      </button>

      {open ? (
        <ProjectSettingsAccordionBody
          project={project}
          photos={photos}
          clientSelectedCount={clientSelectedCount}
          clientOverLimit={clientOverLimit}
          cloudinaryAccount={cloudinaryAccount}
          cloudinaryUsage={cloudinaryUsage}
          cloudinaryUsageLoading={cloudinaryUsageLoading}
          imageKitProject={imageKitProject}
          onProjectUpdated={onProjectUpdated}
          onPhotosUpdated={onPhotosUpdated}
          onFolderRenamed={onFolderRenamed}
          onRequestDelete={onRequestDelete}
        />
      ) : null}
    </div>
  );
}
