"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { MasonryColumnGrid } from "@/components/MasonryColumnGrid";
import { ClientPickIndicator } from "@/components/ClientPickIndicator";
import { ProjectCoverIndicator } from "@/components/ProjectCoverIndicator";
import { MasonryPhoto } from "@/components/MasonryPhoto";
import { ManagePhotoCell } from "@/components/ManagePhotoCell";
import { ManageSelectionOverlay } from "@/components/ManageSelectionOverlay";
import { useMarqueeSelection } from "@/hooks/useMarqueeSelection";
import type { ManagePhotoActivateMeta } from "@/lib/managePhotoActivate";
import type { Photo } from "@/lib/types";

const getPhotoKey = (ph: Photo) => ph.id;

const ManageGridItem = memo(function ManageGridItem({
  photo,
  selected,
  isCover,
  registerRef,
  suppressClickRef,
  onPhotoActivate,
}: {
  photo: Photo;
  selected: boolean;
  isCover: boolean;
  registerRef: (id: string, el: HTMLElement | null) => void;
  suppressClickRef: React.MutableRefObject<boolean>;
  onPhotoActivate: (id: string, meta: ManagePhotoActivateMeta) => void;
}) {
  return (
    <ManagePhotoCell
      photoId={photo.id}
      registerRef={registerRef}
      suppressClickRef={suppressClickRef}
      selected={selected}
      onPhotoActivate={onPhotoActivate}
      aria-label={`${photo.filename}${selected ? ", selected for deletion" : ""}`}
    >
      <MasonryPhoto
        src={photo.cloudinary_url}
        alt={photo.filename}
        className="pointer-events-none select-none transition duration-200 group-hover:brightness-105"
      />
      {photo.is_selected && <ClientPickIndicator />}
      {isCover ? <ProjectCoverIndicator /> : null}
      {selected && <ManageSelectionOverlay />}
    </ManagePhotoCell>
  );
});

export function ManagePhotoGrid({
  photos,
  manageSelectedIds,
  onManagePhotoActivate,
  onManagePhotoMarquee,
  onClearManageSelection,
  coverPhotoId,
}: {
  photos: Photo[];
  manageSelectedIds: Set<string>;
  onManagePhotoActivate: (id: string, meta: ManagePhotoActivateMeta) => void;
  onManagePhotoMarquee: (ids: string[], mergeBase?: string[]) => void;
  onClearManageSelection: () => void;
  coverPhotoId?: string | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<string, HTMLElement>());
  const suppressClickRef = useRef(false);
  const manageSelectedRef = useRef(manageSelectedIds);
  const [marqueeEnabled, setMarqueeEnabled] = useState(false);

  manageSelectedRef.current = manageSelectedIds;

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const update = () => setMarqueeEnabled(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const getItemElements = useCallback(() => cellRefs.current, []);

  const getMergeBase = useCallback(
    () => [...manageSelectedRef.current],
    []
  );

  const registerCellRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) cellRefs.current.set(id, el);
    else cellRefs.current.delete(id);
  }, []);

  const { marqueeBox } = useMarqueeSelection({
    enabled: marqueeEnabled,
    containerRef,
    getItemElements,
    onSelect: onManagePhotoMarquee,
    onClear: onClearManageSelection,
    getMergeBase,
    suppressClickRef,
  });

  const renderItem = useCallback(
    (ph: Photo) => (
      <ManageGridItem
        photo={ph}
        selected={manageSelectedIds.has(ph.id)}
        isCover={ph.id === coverPhotoId}
        registerRef={registerCellRef}
        suppressClickRef={suppressClickRef}
        onPhotoActivate={onManagePhotoActivate}
      />
    ),
    [coverPhotoId, manageSelectedIds, onManagePhotoActivate, registerCellRef]
  );

  return (
    <div
      ref={containerRef}
      className="relative min-h-full select-none px-3 sm:px-4 md:px-8"
    >
      <MasonryColumnGrid
        items={photos}
        getKey={getPhotoKey}
        renderItem={renderItem}
      />

      {marqueeBox && (
        <div
          className="absolute z-[60] border-2 border-text-primary bg-text-primary/15 pointer-events-none"
          style={{
            left: marqueeBox.x,
            top: marqueeBox.y,
            width: marqueeBox.width,
            height: marqueeBox.height,
          }}
          aria-hidden
        />
      )}
    </div>
  );
}
