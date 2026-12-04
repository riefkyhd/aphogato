"use client";

import { useCallback, useMemo } from "react";
import { GalleryPhotoCell } from "@/components/gallery/GalleryPhotoCell";
import { MasonryColumnGrid } from "@/components/MasonryColumnGrid";
import type { Photo } from "@/lib/types";

const getPhotoKey = (ph: Photo) => ph.id;

export function VirtualGalleryGrid({
  photos,
  selectedIds,
  selectionLimitReached = false,
  onTogglePhoto,
  onTogglePhotoId,
  onOpenZoom,
}: {
  photos: Photo[];
  selectedIds: Set<string>;
  selectionLimitReached?: boolean;
  onTogglePhoto?: (index: number) => void;
  onTogglePhotoId?: (photoId: string) => void;
  onOpenZoom?: (photoId: string) => void;
}) {
  const photoIndexById = useMemo(() => {
    const map = new Map<string, number>();
    photos.forEach((photo, idx) => map.set(photo.id, idx));
    return map;
  }, [photos]);

  const handleToggleId = useCallback(
    (id: string) => {
      if (onTogglePhotoId) {
        onTogglePhotoId(id);
        return;
      }
      if (onTogglePhoto) {
        const index = photoIndexById.get(id);
        if (index !== undefined) onTogglePhoto(index);
      }
    },
    [onTogglePhoto, onTogglePhotoId, photoIndexById]
  );

  const renderItem = useCallback(
    (ph: Photo, columnCount: number) => {
      const selected = selectedIds.has(ph.id);
      return (
        <GalleryPhotoCell
          photoId={ph.id}
          cloudinaryUrl={ph.cloudinary_url}
          filename={ph.filename}
          selected={selected}
          selectDisabled={selectionLimitReached && !selected}
          isFinal={ph.stage === "final"}
          columnCount={columnCount}
          onToggleId={handleToggleId}
          onOpenZoomId={onOpenZoom}
        />
      );
    },
    [handleToggleId, onOpenZoom, selectedIds, selectionLimitReached]
  );

  return (
    <MasonryColumnGrid
      items={photos}
      layoutMode="gallery"
      getKey={getPhotoKey}
      renderItem={renderItem}
    />
  );
}
