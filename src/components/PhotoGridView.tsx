"use client";

import { useCallback, useRef } from "react";
import { VirtualGalleryGrid } from "@/components/gallery/VirtualGalleryGrid";
import { MasonryColumnGrid } from "@/components/MasonryColumnGrid";
import { MasonryPhoto } from "@/components/MasonryPhoto";
import { ManagePhotoGrid } from "@/components/ManagePhotoGrid";
import { SelectionOverlay } from "@/components/SelectionOverlay";
import type { ManagePhotoActivateMeta } from "@/lib/managePhotoActivate";
import type { Photo } from "@/lib/types";

const getPhotoKey = (ph: Photo) => ph.id;

export function PhotoGridView({
  photos,
  mode,
  selectedIds,
  onToggleSelect,
  selectionLimitReached = false,
  manageSelectedIds,
  onManagePhotoActivate,
  onManagePhotoMarquee,
  onClearManageSelection,
  facePickMode = false,
  onFacePickPhoto,
  coverPhotoId,
  onOpenZoom,
}: {
  photos: Photo[];
  mode: "gallery" | "dashboard";
  selectedIds: Set<string>;
  onToggleSelect?: (id: string) => void;
  selectionLimitReached?: boolean;
  manageSelectedIds?: Set<string>;
  onManagePhotoActivate?: (id: string, meta: ManagePhotoActivateMeta) => void;
  onManagePhotoMarquee?: (ids: string[], mergeBase?: string[]) => void;
  onClearManageSelection?: () => void;
  facePickMode?: boolean;
  onFacePickPhoto?: (photo: Photo) => void;
  coverPhotoId?: string | null;
  onOpenZoom?: (photoId: string) => void;
}) {
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const selectedRef = useRef(selectedIds);
  selectedRef.current = selectedIds;
  const limitReachedRef = useRef(selectionLimitReached);
  limitReachedRef.current = selectionLimitReached;

  const handleToggleGalleryPhotoId = useCallback(
    (id: string) => {
      if (!onToggleSelect) return;
      const photo = photosRef.current.find((item) => item.id === id);
      if (!photo) return;
      if (facePickMode && onFacePickPhoto) {
        onFacePickPhoto(photo);
        return;
      }
      if (limitReachedRef.current && !selectedRef.current.has(photo.id)) return;
      onToggleSelect(photo.id);
    },
    [facePickMode, onFacePickPhoto, onToggleSelect]
  );

  const manageMode =
    mode === "dashboard" &&
    Boolean(
      onManagePhotoActivate &&
        onManagePhotoMarquee &&
        onClearManageSelection &&
        manageSelectedIds
    );

  if (mode === "gallery" && onToggleSelect) {
    return (
      <VirtualGalleryGrid
        photos={photos}
        selectedIds={selectedIds}
        selectionLimitReached={selectionLimitReached}
        onOpenZoom={onOpenZoom}
        onTogglePhotoId={handleToggleGalleryPhotoId}
      />
    );
  }

  if (manageMode && manageSelectedIds && onManagePhotoActivate) {
    return (
      <ManagePhotoGrid
        photos={photos}
        manageSelectedIds={manageSelectedIds}
        onManagePhotoActivate={onManagePhotoActivate}
        onManagePhotoMarquee={onManagePhotoMarquee!}
        onClearManageSelection={onClearManageSelection!}
        coverPhotoId={coverPhotoId}
      />
    );
  }

  return (
    <MasonryColumnGrid
      items={photos}
      getKey={getPhotoKey}
      renderItem={(ph) => (
        <div className="relative w-full break-inside-avoid">
          <MasonryPhoto src={ph.cloudinary_url} alt={ph.filename} />
          {ph.is_selected && <SelectionOverlay />}
        </div>
      )}
    />
  );
}
