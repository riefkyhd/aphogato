import "server-only";
import { cache } from "react";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { normalizeProject } from "@/lib/normalizeProject";
import { getProjectFaceSearchStatus } from "@/lib/faces/projectFaceCounts";
import { fetchAllProjectPhotos } from "@/lib/photos/fetchProjectPhotos";
import type { FaceSearchStatus } from "@/lib/faces/types";
import type { Photo, Project } from "@/lib/types";

export type GalleryData = {
  project: Project;
  photos: Photo[];
  confirmedSelectedIds: string[];
  faceSearch: FaceSearchStatus;
};

const PUBLIC_GALLERY_PROJECT_COLUMNS =
  "id, name, client_name, gallery_token, status, max_photo_selection, face_search_enabled, cover_photo_id, gdrive_finals_share_url, created_at";

/** Load gallery project + photos from Supabase (deduplicated per server request). */
export const loadGalleryByToken = cache(async function loadGalleryByToken(
  token: string
): Promise<GalleryData | null> {
  const supabase = createAdminSupabase();

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select(PUBLIC_GALLERY_PROJECT_COLUMNS)
    .eq("gallery_token", token)
    .single();

  if (projectError || !project) return null;

  const p = normalizeProject(project as unknown as Project);
  const [all, faceSearch] = await Promise.all([
    fetchAllProjectPhotos(supabase, project.id),
    getProjectFaceSearchStatus(supabase, project.id, p.face_search_enabled),
  ]);

  return {
    project: p,
    photos: all,
    confirmedSelectedIds: all.filter((ph) => ph.is_selected).map((ph) => ph.id),
    faceSearch,
  };
});
