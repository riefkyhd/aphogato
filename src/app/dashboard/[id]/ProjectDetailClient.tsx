"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FEATURES } from "@/lib/features";
import { DashboardMain } from "@/components/layout/DashboardShell";
import {
  startRouteProgress,
  useSyncRouteHeader,
} from "@/components/layout/RouteHeaderContext";
import { markProjectsStatusDirty } from "@/lib/projects/invalidateProjectsViews";
import { FileText, Plus, Receipt } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { PhotoDropHint } from "@/components/PhotoDropHint";
import { PhotoGallerySection } from "@/components/PhotoGallerySection";
import { StatusDot, type ProjectStatus } from "@/components/StatusDot";
import { ServiceBadges } from "@/components/common/ServiceBadges";
import { PaymentStatusBadge } from "@/components/common/PaymentStatusBadge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/loading/Skeleton";
import { usePhotoDropZone } from "@/hooks/usePhotoDropZone";
import { useManagePhotoActivation } from "@/hooks/useManagePhotoActivation";
import { usePhotoManageSelection } from "@/hooks/usePhotoManageSelection";
import { useProjectPhotoUpload } from "@/hooks/useProjectPhotoUpload";
import { useSyncServerPhotos } from "@/hooks/useSyncServerPhotos";
import { ProjectActions } from "./ProjectActions";
import { DeliverablesChecklist } from "@/components/DeliverablesChecklist";
import { ProjectSettingsAccordion } from "@/components/projects/ProjectSettingsAccordion";
import { ProjectCloudinaryUsageBadge } from "@/components/cloudinary/ProjectCloudinaryUsageBadge";
import { ProjectImageKitBadge } from "@/components/imagekit/ProjectImageKitBadge";
import { MediaUnavailableBanner } from "@/components/media/MediaUnavailable";
import {
  CLOUDINARY_DISABLED_MESSAGE,
  isCloudinaryAccountDisabled,
} from "@/lib/cloudinary/accountStatus";
import { useProjectCloudinaryUsage } from "@/hooks/useProjectCloudinaryUsage";
import { isImageKitProject } from "@/lib/storage/provider";
import { normalizeProject } from "@/lib/normalizeProject";
import {
  isOverSelectionLimit,
  normalizeMaxPhotoSelection,
} from "@/lib/photoSelectionLimit";
import { resolveProjectCoverUrl } from "@/lib/projectCover";
import type {
  CalendarEvent,
  DeliverableItem,
  ExpenseEntry,
  IncomeEntry,
  Photo,
  PhotoStage,
  Project,
} from "@/lib/types";
import type { SavedQuotation } from "@/lib/quotations/db";
import { cn } from "@/lib/utils";

const TabFallback = () => (
  <div className="space-y-4 py-4" aria-busy="true">
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-40 w-full" />
  </div>
);

const ProjectCostsSummary = dynamic(
  () =>
    import("@/components/projects/ProjectCostsSummary").then(
      (m) => m.ProjectCostsSummary
    ),
  { ssr: false, loading: TabFallback }
);

const ProjectScheduleSection = dynamic(
  () =>
    import("@/components/projects/ProjectScheduleSection").then(
      (m) => m.ProjectScheduleSection
    ),
  { ssr: false, loading: TabFallback }
);

const ProjectDealSection = dynamic(
  () =>
    import("@/components/projects/ProjectDealSection").then(
      (m) => m.ProjectDealSection
    ),
  { ssr: false, loading: TabFallback }
);

const DeletePhotosDialog = dynamic(
  () =>
    import("@/components/DeletePhotosDialog").then((m) => m.DeletePhotosDialog),
  { ssr: false }
);

const DeleteProjectDialog = dynamic(
  () =>
    import("@/components/DeleteProjectDialog").then(
      (m) => m.DeleteProjectDialog
    ),
  { ssr: false }
);

const CancelUploadDialog = dynamic(
  () =>
    import("@/components/CancelUploadDialog").then((m) => m.CancelUploadDialog),
  { ssr: false }
);

const UploadProgressDock = dynamic(
  () =>
    import("@/components/UploadProgressDock").then((m) => m.UploadProgressDock),
  { ssr: false }
);

type ProjectWorkspaceTab = "photos" | "budget" | "schedule" | "deal";

export function ProjectDetailClient({
  project,
  initialPhotos,
  initialEvent = null,
  initialQuotation = null,
  initialIncome = null,
  initialExpenses = [],
  initialDeliverables,
}: {
  project: Project;
  initialPhotos: Photo[];
  initialEvent?: CalendarEvent | null;
  initialQuotation?: SavedQuotation | null;
  initialIncome?: IncomeEntry | null;
  initialExpenses?: ExpenseEntry[];
  initialDeliverables?: DeliverableItem[];
}) {
  const router = useRouter();
  const { guardSensitiveAction } = usePrivacyLockContext();
  const [projectState, setProjectState] = useState(project);
  const [photos, setPhotos] = useState(initialPhotos);
  const [linkedIncomeState, setLinkedIncomeState] =
    useState<IncomeEntry | null>(initialIncome);
  const [linkedExpensesState, setLinkedExpensesState] =
    useState<ExpenseEntry[]>(initialExpenses);
  const [currentStage, setCurrentStage] = useState<PhotoStage>("proof");
  const [activeTab, setActiveTab] = useState<ProjectWorkspaceTab>("photos");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [cloudinaryUsageRequested, setCloudinaryUsageRequested] = useState(
    !FEATURES.photographerFirstUi
  );

  useEffect(() => {
    setProjectState(project);
  }, [project]);

  useEffect(() => {
    setLinkedIncomeState(initialIncome);
  }, [initialIncome]);

  useEffect(() => {
    setLinkedExpensesState(initialExpenses);
  }, [initialExpenses]);

  useSyncRouteHeader({
    title: projectState.name,
    backHref: "/dashboard/galleries",
  });

  useEffect(() => {
    if (!FEATURES.faceSearch || !projectState.face_search_enabled) return;
    void import("@/lib/faces/faceIndexClient").then((m) =>
      m.preloadFaceIndexWorker()
    );
  }, [projectState.face_search_enabled]);

  const faceSearchActive =
    FEATURES.faceSearch && projectState.face_search_enabled;

  const setPhotosFromServer = useCallback((next: Photo[]) => {
    setPhotos(next);
  }, []);

  const markProjectMutated = useCallback(() => {
    markProjectsStatusDirty();
  }, []);

  const applyServerPhotos = useCallback(
    (next: Photo[]) => {
      setPhotosFromServer(next);
      markProjectMutated();
    },
    [setPhotosFromServer, markProjectMutated]
  );

  useSyncServerPhotos(initialPhotos, setPhotos);

  const upload = useProjectPhotoUpload(
    projectState.id,
    setPhotosFromServer,
    markProjectMutated,
    faceSearchActive,
    projectState.storage_provider === "imagekit"
      ? "imagekit"
      : projectState.storage_provider === "gdrive"
        ? "gdrive"
        : "cloudinary"
  );

  const displayedPhotos = useMemo(() => {
    return photos.filter((p) => (p.stage ?? "proof") === currentStage);
  }, [photos, currentStage]);

  const proofsCount = useMemo(
    () => photos.filter((p) => (p.stage ?? "proof") === "proof").length,
    [photos]
  );
  const finalsCount = useMemo(
    () => photos.filter((p) => p.stage === "final").length,
    [photos]
  );

  const photoIdsForStage = useMemo(
    () => displayedPhotos.map((p) => p.id),
    [displayedPhotos]
  );

  const manage = usePhotoManageSelection(photoIdsForStage);
  const manageActivation = useManagePhotoActivation(manage);

  const clientSelectedIds = useMemo(() => {
    const s = new Set<string>();
    for (const p of displayedPhotos) {
      if (p.is_selected) s.add(p.id);
    }
    return s;
  }, [displayedPhotos]);

  const clientSelectedCount = clientSelectedIds.size;
  const maxSelection = normalizeMaxPhotoSelection(
    projectState.max_photo_selection
  );
  const clientOverLimit = isOverSelectionLimit(
    clientSelectedCount,
    maxSelection
  );

  const photosToDelete = useMemo(() => {
    const set = manage.manageSelected;
    return displayedPhotos.filter((p) => set.has(p.id));
  }, [displayedPhotos, manage.manageSelected]);

  const clientPicksInDelete = useMemo(() => {
    const set = manage.manageSelected;
    return displayedPhotos.filter((p) => set.has(p.id) && p.is_selected);
  }, [displayedPhotos, manage.manageSelected]);

  const { isDragging, draggedFileCount } = usePhotoDropZone({
    enabled: !upload.uploading,
    onDropFiles: upload.uploadFiles,
  });

  const confirmDeletePhotos = useCallback(async () => {
    const ids = photosToDelete.map((p) => p.id);
    if (ids.length === 0) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${projectState.id}/photos/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoIds: ids }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error ?? "Failed to delete photos");
        return;
      }
      toast.success(
        ids.length === 1 ? "Photo deleted" : `${ids.length} photos deleted`
      );
      setPhotos((prev) => prev.filter((p) => !manage.manageSelected.has(p.id)));
      manage.clear();
      setDeleteDialogOpen(false);
      markProjectMutated();
    } catch {
      toast.error("Failed to delete photos");
    } finally {
      setDeleting(false);
    }
  }, [
    photosToDelete,
    projectState.id,
    manage,
    markProjectMutated,
  ]);

  const confirmDeleteProject = useCallback(async () => {
    const runDelete = async () => {
      setDeletingProject(true);
      try {
        const res = await fetch(`/api/projects/${projectState.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          toast.error(data?.error ?? "Failed to delete project");
          return;
        }
        toast.success("Project deleted");
        setDeleteProjectOpen(false);
        markProjectMutated();
        startRouteProgress();
        router.push("/dashboard/galleries");
      } catch {
        toast.error("Failed to delete project");
      } finally {
        setDeletingProject(false);
      }
    };

    if (guardSensitiveAction) {
      guardSensitiveAction(() => void runDelete());
    } else {
      void runDelete();
    }
  }, [projectState.id, guardSensitiveAction, markProjectMutated, router]);

  const setCoverFromSelection = useCallback(async () => {
    const selectedIds = Array.from(manage.manageSelected);
    if (selectedIds.length !== 1) {
      toast.error("Select exactly one photo to set as cover");
      return;
    }
    const photoId = selectedIds[0];
    try {
      const res = await fetch(`/api/projects/${projectState.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cover_photo_id: photoId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Failed to update cover photo");
        return;
      }
      setProjectState(normalizeProject(json.project as Project));
      markProjectMutated();
      toast.success("Cover photo updated");
      manage.clear();
    } catch {
      toast.error("Failed to update cover photo");
    }
  }, [manage, markProjectMutated, projectState.id]);

  const isCloudinaryProject =
    projectState.storage_provider !== "imagekit" &&
    projectState.storage_provider !== "gdrive";
  const imageKitProject = isImageKitProject(projectState);

  const {
    account: cloudinaryAccount,
    usage: cloudinaryUsage,
    loading: cloudinaryUsageLoading,
  } = useProjectCloudinaryUsage(
    isCloudinaryProject ? projectState.cloudinary_account : null,
    { enabled: cloudinaryUsageRequested }
  );

  const coverImageUrl = useMemo(
    () => resolveProjectCoverUrl(projectState, photos),
    [projectState, photos]
  );

  return (
    <>
      {isDragging && (
        <PhotoDropHint
          projectName={projectState.name}
          fileCount={draggedFileCount}
        />
      )}

      {upload.uploading && upload.progress && (
        <UploadProgressDock
          progress={upload.progress}
          onCancel={upload.requestCancelUpload}
        />
      )}

      {upload.cancelDialogOpen && upload.progress && (
        <CancelUploadDialog
          open={upload.cancelDialogOpen}
          progress={upload.progress}
          uploadedCount={upload.uploadedCount}
          onClose={upload.dismissCancelDialog}
          onConfirm={upload.confirmCancelUpload}
        />
      )}

      {deleteDialogOpen ? (
        <DeletePhotosDialog
          open={deleteDialogOpen}
          photos={photosToDelete}
          clientSelectedPhotos={clientPicksInDelete}
          deleting={deleting}
          onClose={() => setDeleteDialogOpen(false)}
          onConfirm={confirmDeletePhotos}
        />
      ) : null}

      {deleteProjectOpen ? (
        <DeleteProjectDialog
          open={deleteProjectOpen}
          projectName={projectState.name}
          photoCount={photos.length}
          deleting={deletingProject}
          onClose={() => setDeleteProjectOpen(false)}
          onConfirm={confirmDeleteProject}
        />
      ) : null}

      <DashboardMain>
        <header className="mb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-light tracking-[0.05em] uppercase break-words">
                {projectState.name}
              </h1>
              <p className="mt-1 text-text-secondary text-[14px]">
                {projectState.client_name ?? "-"}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[11px] uppercase tracking-label text-text-muted">
                <StatusDot status={projectState.status as ProjectStatus} />
                <ServiceBadges services={projectState.services} size="sm" />
                <PaymentStatusBadge status={projectState.payment_status} size="sm" />
                {FEATURES.quotations && (
                  initialQuotation ? (
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/dashboard/quotations?id=${initialQuotation.id}`}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border border-border bg-bg-secondary hover:bg-bg-elevated text-text-primary text-[10px] uppercase tracking-label transition-colors"
                        title="View quotation"
                      >
                        <FileText className="h-3 w-3 text-text-muted" aria-hidden />
                        <span>Quote {initialQuotation.quote_number}</span>
                      </Link>
                      {FEATURES.invoices && (
                        <Link
                          href={`/dashboard/invoices?from=${initialQuotation.id}`}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border border-border bg-bg-secondary hover:bg-bg-elevated text-text-primary text-[10px] uppercase tracking-label transition-colors"
                          title="View invoice"
                        >
                          <Receipt className="h-3 w-3 text-text-muted" aria-hidden />
                          <span>Invoice</span>
                        </Link>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={`/dashboard/quotations?project_id=${projectState.id}&client=${encodeURIComponent(projectState.client_name || "")}&title=${encodeURIComponent(projectState.name)}`}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border border-dashed border-border hover:border-text-secondary bg-transparent hover:bg-bg-secondary text-text-secondary hover:text-text-primary text-[10px] uppercase tracking-label transition-colors"
                      title="Create quotation for this project"
                    >
                      <Plus className="h-3 w-3" aria-hidden />
                      <span>Create Quotation</span>
                    </Link>
                  )
                )}
                <span>
                  {photos.length} photo{photos.length === 1 ? "" : "s"}
                </span>
                <span>
                  {clientSelectedCount} client pick
                  {clientSelectedCount === 1 ? "" : "s"}
                </span>
                {projectState.storage_provider === "gdrive" ? (
                  <span className="text-[10px] text-text-secondary border border-border px-1.5 py-0.5">
                    Google Drive
                  </span>
                ) : imageKitProject ? (
                  <ProjectImageKitBadge />
                ) : FEATURES.cloudinarySettings && !FEATURES.photographerFirstUi ? (
                  <ProjectCloudinaryUsageBadge
                    account={cloudinaryAccount}
                    usage={cloudinaryUsage}
                    loading={cloudinaryUsageLoading}
                  />
                ) : null}
              </div>
            </div>

            <ProjectActions
              projectId={projectState.id}
              galleryToken={projectState.gallery_token}
              status={projectState.status as ProjectStatus}
              photos={photos}
              cloudinaryAccount={cloudinaryAccount}
              cloudinaryUsage={cloudinaryUsage}
              cloudinaryUsageLoading={cloudinaryUsageLoading}
              storageProvider={
                projectState.storage_provider === "imagekit"
                  ? "imagekit"
                  : projectState.storage_provider === "gdrive"
                    ? "gdrive"
                    : "cloudinary"
              }
              currentStage={currentStage}
              onPhotosSynced={applyServerPhotos}
              onDeleteProject={() => setDeleteProjectOpen(true)}
              onStatusChange={(status) =>
                setProjectState((prev) => ({ ...prev, status }))
              }
              faceSearchEnabled={faceSearchActive}
              coverImageUrl={coverImageUrl}
              upload={upload}
              onShareDialogOpen={() => setCloudinaryUsageRequested(true)}
            />
          </div>

          <div className="mt-6 border-b border-border pb-4 flex justify-start">
            <SegmentedControl
              value={activeTab}
              aria-label="Project workspaces"
              options={[
                { value: "photos", label: `Photos (${photos.length})` },
                { value: "budget", label: "Budget & Costs" },
                { value: "schedule", label: "Schedule & Brief" },
                { value: "deal", label: "Deal & Docs" },
              ]}
              onChange={(val) =>
                setActiveTab(val as ProjectWorkspaceTab)
              }
            />
          </div>
        </header>

        {activeTab === "photos" && (
          <section aria-label="Photo gallery" className="space-y-6">
            {FEATURES.deliverables ? (
              <div className="border border-border bg-bg-secondary p-4 sm:p-5">
                <DeliverablesChecklist
                  projectId={projectState.id}
                  initialItems={initialDeliverables}
                  compact
                />
              </div>
            ) : null}

            {/* Proofs vs Edited Finals Stage Selector */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="inline-flex w-full sm:w-auto rounded-sm border border-border bg-bg-secondary p-1">
                <button
                  type="button"
                  onClick={() => setCurrentStage("proof")}
                  className={cn(
                    "flex-1 sm:flex-none min-h-[44px] sm:min-h-0 rounded-sm px-3 py-1.5 text-[12px] uppercase tracking-label font-medium transition-colors",
                    currentStage === "proof"
                      ? "bg-bg-primary text-text-primary shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  Proofs / Culling ({proofsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStage("final")}
                  className={cn(
                    "flex-1 sm:flex-none min-h-[44px] sm:min-h-0 rounded-sm px-3 py-1.5 text-[12px] uppercase tracking-label font-medium transition-colors",
                    currentStage === "final"
                      ? "bg-bg-primary text-text-primary shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  Edited Finals ({finalsCount})
                </button>
              </div>

              {currentStage === "final" && projectState.gdrive_finals_share_url ? (
                <a
                  href={projectState.gdrive_finals_share_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-[12px] uppercase tracking-label text-text-secondary hover:text-text-primary transition-colors"
                >
                  Open Finals on Google Drive ↗
                </a>
              ) : null}
            </div>

            {displayedPhotos.length > 0 && (
              <p className="mb-4 text-[11px] text-text-muted leading-relaxed max-w-3xl">
                <span className="md:hidden">
                  Tap to preview · long-press to select for delete.
                </span>
                <span className="hidden md:inline">
                  Click to select · drag to box-select · Ctrl+click or long-press
                  for multi-select · select one photo and use Set cover for link
                  previews · Esc to clear.
                </span>
              </p>
            )}

            <div
              className="select-none"
              onSelectCapture={(e) => {
                if (manage.count > 0) e.preventDefault();
              }}
            >
              {isCloudinaryProject &&
              !FEATURES.photographerFirstUi &&
              isCloudinaryAccountDisabled(cloudinaryUsage) ? (
                <MediaUnavailableBanner message={CLOUDINARY_DISABLED_MESSAGE} />
              ) : null}
              <PhotoGallerySection
                photos={displayedPhotos}
                mode="dashboard"
                viewStorageId={`${projectState.gallery_token}-${currentStage}`}
                selectedIds={clientSelectedIds}
                manageSelectedIds={manage.manageSelected}
                onManagePhotoActivate={manageActivation.activate}
                onManagePhotoMarquee={manage.setMarqueeHits}
                managePreviewId={manageActivation.previewId}
                onClearManageSelection={manageActivation.clearAll}
                onCloseManagePreview={manageActivation.closePreview}
                onDeletePhotos={() => setDeleteDialogOpen(true)}
                coverPhotoId={projectState.cover_photo_id}
                onSetCover={() => void setCoverFromSelection()}
              />
            </div>

            <p className="mt-6 text-[12px] text-text-muted leading-relaxed">
              {displayedPhotos.length === 0
                ? currentStage === "final"
                  ? "Drop edited final JPEGs from Lightroom here, or sync from your Google Drive Finals folder."
                  : "Drag photos anywhere on this page, or use Upload photos. Then share the gallery link with your client."
                : currentStage === "final"
                  ? "Edited finals are ready for luxury client delivery and full-res download."
                  : "Your client selects favorites from the gallery link."}
            </p>
          </section>
        )}

        {activeTab === "budget" && (
          <section aria-label="Shoot budget and costs">
            <ProjectCostsSummary
              project={projectState}
              event={initialEvent}
              quotation={initialQuotation}
              initialExpenses={linkedExpensesState}
              onExpensesChanged={setLinkedExpensesState}
            />
          </section>
        )}

        {activeTab === "schedule" && (
          <section aria-label="Schedule and moodboard">
            <ProjectScheduleSection
              project={projectState}
              event={initialEvent}
            />
          </section>
        )}

        {activeTab === "deal" && (
          <section aria-label="Deal and client documents">
            <ProjectDealSection
              project={projectState}
              event={initialEvent}
              quotation={initialQuotation}
              income={linkedIncomeState}
              onPaymentStatusChange={(status) =>
                setProjectState((prev) => ({ ...prev, payment_status: status }))
              }
              onIncomeUpdated={(nextPaidIdr) =>
                setLinkedIncomeState((prev) =>
                  prev
                      ? { ...prev, amount: nextPaidIdr }
                      : {
                          id: "local-income",
                          entry_date: new Date().toISOString().slice(0, 10),
                          amount: nextPaidIdr,
                          currency: initialQuotation?.currency || "IDR",
                          exchange_rate_to_idr:
                            initialQuotation?.exchange_rate_to_idr || 1,
                          exchange_rate_date: new Date()
                            .toISOString()
                            .slice(0, 10),
                          original_amount: null,
                          client_name: projectState.client_name ?? "",
                          description: projectState.name,
                          event_id: initialEvent?.id ?? null,
                          notes: null,
                          created_at: new Date().toISOString(),
                        }
                )
              }
            />
          </section>
        )}

        <div className="mt-12 pt-8 border-t border-border">
          <ProjectSettingsAccordion
            project={projectState}
            photos={photos}
            clientSelectedCount={clientSelectedCount}
            clientOverLimit={clientOverLimit}
            cloudinaryAccount={cloudinaryAccount}
            cloudinaryUsage={cloudinaryUsage}
            cloudinaryUsageLoading={cloudinaryUsageLoading}
            imageKitProject={imageKitProject}
            onProjectUpdated={(next) => {
              setProjectState(next);
              markProjectMutated();
            }}
            onPhotosUpdated={setPhotosFromServer}
            onFolderRenamed={markProjectMutated}
            onRequestDelete={() => setDeleteProjectOpen(true)}
            onOpenChange={(isOpen) => {
              if (isOpen) setCloudinaryUsageRequested(true);
            }}
          />
        </div>
      </DashboardMain>
    </>
  );
}
