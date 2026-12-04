"use client";

import { memo } from "react";
import { Download, ZoomIn } from "lucide-react";
import { MasonryPhoto } from "@/components/MasonryPhoto";
import { isGDriveUrl } from "@/lib/gdriveUrls";
import { cn } from "@/lib/utils";

export const GalleryPhotoCell = memo(function GalleryPhotoCell({
  photoId,
  cloudinaryUrl,
  filename,
  selected,
  selectDisabled = false,
  isFinal = false,
  columnCount = 2,
  onToggle,
  onToggleId,
  onOpenZoom,
  onOpenZoomId,
}: {
  photoId?: string;
  cloudinaryUrl: string;
  filename: string;
  selected: boolean;
  selectDisabled?: boolean;
  isFinal?: boolean;
  columnCount?: number;
  onToggle?: () => void;
  onToggleId?: (photoId: string) => void;
  onOpenZoom?: () => void;
  onOpenZoomId?: (photoId: string) => void;
}) {
  const downloadTarget =
    isGDriveUrl(cloudinaryUrl) && photoId
      ? `/api/media/${encodeURIComponent(photoId)}?download=1`
      : null;

  const hasZoom = Boolean(onOpenZoom || (onOpenZoomId && photoId));

  function triggerToggle() {
    if (selectDisabled) return;
    if (onToggleId && photoId) {
      onToggleId(photoId);
    } else {
      onToggle?.();
    }
  }

  function triggerZoom() {
    if (onOpenZoomId && photoId) {
      onOpenZoomId(photoId);
    } else {
      onOpenZoom?.();
    }
  }

  function handleCellClick() {
    if (hasZoom) {
      triggerZoom();
    } else {
      triggerToggle();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCellClick();
    }
  }

  return (
    <div className="group relative w-full [content-visibility:auto] [contain-intrinsic-size:auto_280px]">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Open preview and zoom for ${filename}`}
        onClick={handleCellClick}
        onKeyDown={handleKeyDown}
        className="relative w-full cursor-pointer touch-manipulation overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
      >
        <MasonryPhoto
          src={cloudinaryUrl}
          alt={filename}
          variant="gallery"
          galleryColumnCount={columnCount}
          className="pointer-events-none select-none transition duration-200 group-hover:brightness-105"
        />

        {/* Selected White Border */}
        {selected ? (
          <div
            className="absolute inset-0 border-2 border-white pointer-events-none z-10"
            aria-hidden
          />
        ) : null}

        {/* Filename badge on hover / focus */}
        <div className="absolute top-2 left-2 z-20 pointer-events-none max-w-[calc(100%-3.5rem)] rounded-sm bg-black/75 px-2 py-1 backdrop-blur-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <p className="truncate font-mono text-[11px] tracking-tight text-white/95 leading-tight">
            {filename}
          </p>
        </div>

        {/* Dedicated Select Button in Top-Right Corner */}
        <button
          type="button"
          disabled={selectDisabled}
          aria-label={selected ? `Deselect ${filename}` : `Select ${filename}`}
          aria-pressed={selected}
          onClick={(e) => {
            e.stopPropagation();
            triggerToggle();
          }}
          className={cn(
            "absolute top-0 right-0 z-20 flex h-11 w-11 sm:h-9 sm:w-9 sm:top-2 sm:right-2 items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
            selected
              ? "opacity-100"
              : "opacity-80 sm:opacity-0 sm:group-hover:opacity-100 text-white",
            selectDisabled && "cursor-not-allowed opacity-30"
          )}
        >
          {selected ? (
            <div className="flex h-5 w-5 items-center justify-center bg-white shadow-sm">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M2 6.5L4.5 9L10 3.5"
                  stroke="#0a0a0a"
                  strokeWidth="1.5"
                  strokeLinecap="square"
                />
              </svg>
            </div>
          ) : (
            <div className="h-5 w-5 border border-white/80 bg-black/40 backdrop-blur-sm" />
          )}
        </button>

        {/* Dedicated Zoom Lens Button in Bottom-Left Corner */}
        {hasZoom ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerZoom();
            }}
            aria-label={`Zoom photo ${filename}`}
            className="absolute bottom-0 left-0 z-20 flex h-11 w-11 sm:h-8 sm:w-8 sm:bottom-2 sm:left-2 items-center justify-center text-white/90 transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white"
          >
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-sm bg-black/60 shadow-sm backdrop-blur-md">
              <ZoomIn className="h-4 w-4" aria-hidden />
            </div>
          </button>
        ) : null}

        {/* Final Download Button */}
        {isFinal && downloadTarget ? (
          <a
            href={downloadTarget}
            download={filename}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Download full resolution ${filename}`}
            className="absolute bottom-0 right-0 z-20 flex h-11 w-11 sm:h-8 sm:w-8 sm:bottom-2 sm:right-2 items-center justify-center text-text-primary transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-primary"
          >
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-sm bg-bg-secondary/90 shadow-sm backdrop-blur-md">
              <Download className="h-4 w-4" aria-hidden />
            </div>
          </a>
        ) : null}
      </div>
    </div>
  );
});
