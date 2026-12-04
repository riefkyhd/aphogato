import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import {
  GDriveAuthError,
  getDriveFileMeta,
  getGDriveAccessToken,
} from "@/lib/gdrive/client";

export const runtime = "nodejs";

const MAX_UUID_CACHE_ENTRIES = 500;
const UUID_CACHE_TTL_MS = 10 * 60 * 1000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ResolvedMediaRecord = {
  fileId: string;
  filename: string;
};

const uuidMediaCache = new Map<
  string,
  { record: ResolvedMediaRecord; expiresAt: number }
>();
const uuidInflight = new Map<string, Promise<ResolvedMediaRecord>>();

function setBoundedUuidCache(uuid: string, record: ResolvedMediaRecord) {
  if (!uuidMediaCache.has(uuid) && uuidMediaCache.size >= MAX_UUID_CACHE_ENTRIES) {
    const oldestKey = uuidMediaCache.keys().next().value;
    if (oldestKey !== undefined) {
      uuidMediaCache.delete(oldestKey);
    }
  }
  uuidMediaCache.set(uuid, {
    record,
    expiresAt: Date.now() + UUID_CACHE_TTL_MS,
  });
}

async function resolveUuidToDriveFile(uuid: string): Promise<ResolvedMediaRecord> {
  const cached = uuidMediaCache.get(uuid);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.record;
  }

  const inflight = uuidInflight.get(uuid);
  if (inflight) {
    return inflight;
  }

  const promise = (async () => {
    try {
      const supabase = createAdminSupabase();
      let fileId = uuid;
      let filename = "photo.jpg";

      const { data: photo } = await supabase
        .from("photos")
        .select("id, filename, gdrive_file_id, cloudinary_url")
        .eq("id", uuid)
        .maybeSingle();

      if (photo) {
        filename = photo.filename;
        if (photo.gdrive_file_id) {
          fileId = photo.gdrive_file_id;
        } else if (photo.cloudinary_url?.startsWith("gdrive://")) {
          fileId = photo.cloudinary_url.replace("gdrive://", "");
        }
      } else {
        const { data: ref } = await supabase
          .from("project_references")
          .select("id, filename, cloudinary_url")
          .eq("id", uuid)
          .maybeSingle();

        if (ref?.cloudinary_url?.startsWith("gdrive://")) {
          filename = ref.filename;
          fileId = ref.cloudinary_url.replace("gdrive://", "");
        }
      }

      const record = { fileId, filename };
      if (fileId !== uuid) {
        setBoundedUuidCache(uuid, record);
      }
      return record;
    } finally {
      uuidInflight.delete(uuid);
    }
  })();

  uuidInflight.set(uuid, promise);
  return promise;
}

function matchesIfNoneMatch(headerValue: string | null, etag: string): boolean {
  if (!headerValue) return false;
  return headerValue
    .split(",")
    .some((candidate) => candidate.trim() === etag || candidate.trim() === "*");
}

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const IMMUTABLE_CACHE_CONTROL =
  "public, max-age=31536000, s-maxage=31536000, immutable";
const FALLBACK_CACHE_CONTROL = "public, max-age=60, s-maxage=60";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const photoOrFileId = params.id;
  if (!photoOrFileId) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: NO_STORE_HEADERS,
    });
  }

  const url = new URL(request.url);
  const widthParam = url.searchParams.get("w");
  const downloadParam = url.searchParams.get("download") === "1";

  let fileId = photoOrFileId;
  let filename = "photo.jpg";

  if (UUID_RE.test(photoOrFileId)) {
    const resolved = await resolveUuidToDriveFile(photoOrFileId);
    fileId = resolved.fileId;
    filename = resolved.filename;
  }

  try {
    // 1. Full-Resolution Master Download Mode (?download=1)
    if (downloadParam) {
      const token = await getGDriveAccessToken();
      const driveRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!driveRes.ok) {
        return new NextResponse("File Not Found on Drive", {
          status: driveRes.status,
          headers: NO_STORE_HEADERS,
        });
      }

      const contentType =
        driveRes.headers.get("content-type") ?? "image/jpeg";
      const contentLength = driveRes.headers.get("content-length");

      const responseHeaders: Record<string, string> = {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
        "Cache-Control": "private, no-cache, no-store, max-age=0",
      };
      if (contentLength) {
        responseHeaders["Content-Length"] = contentLength;
      }

      return new NextResponse(driveRes.body, {
        status: 200,
        headers: responseHeaders,
      });
    }

    // 2. Responsive Thumbnail & Lightbox Mode (?w=...)
    const requestedWidth = widthParam ? parseInt(widthParam, 10) : 900;
    const targetWidth = Number.isNaN(requestedWidth)
      ? 900
      : Math.min(2560, Math.max(80, requestedWidth));

    const resizedEtag = `W/"${fileId}-w${targetWidth}"`;
    const rawEtag = `W/"${fileId}-raw"`;
    const ifNoneMatch = request.headers.get("if-none-match");

    if (matchesIfNoneMatch(ifNoneMatch, resizedEtag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: resizedEtag,
          "Cache-Control": IMMUTABLE_CACHE_CONTROL,
        },
      });
    }

    const [token, meta] = await Promise.all([
      getGDriveAccessToken(),
      getDriveFileMeta(fileId),
    ]);

    if (!meta) {
      return new NextResponse("File Not Found", {
        status: 404,
        headers: NO_STORE_HEADERS,
      });
    }

    let thumbUrl = meta.thumbnailLink;
    if (thumbUrl) {
      // Google Drive thumbnailLink format: https://lh3.googleusercontent.com/...=s220
      if (targetWidth <= 120) {
        thumbUrl = thumbUrl.replace(/=s\d+.*$/, "=w120-h120-c");
      } else {
        thumbUrl = thumbUrl.replace(/=s\d+.*$/, `=s${targetWidth}`);
      }

      const thumbRes = await fetch(thumbUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (thumbRes.ok) {
        const contentType =
          thumbRes.headers.get("content-type") ?? "image/jpeg";
        const contentLength = thumbRes.headers.get("content-length");
        const headers: Record<string, string> = {
          "Content-Type": contentType,
          "Cache-Control": IMMUTABLE_CACHE_CONTROL,
          ETag: resizedEtag,
        };
        if (contentLength) {
          headers["Content-Length"] = contentLength;
        }
        return new NextResponse(thumbRes.body, {
          status: 200,
          headers,
        });
      }
    }

    if (matchesIfNoneMatch(ifNoneMatch, rawEtag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: rawEtag,
          "Cache-Control": FALLBACK_CACHE_CONTROL,
        },
      });
    }

    // Fallback: Stream directly from Drive with short TTL until thumbnailLink is generated
    const fallbackRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!fallbackRes.ok) {
      return new NextResponse("Media Unavailable", {
        status: fallbackRes.status,
        headers: NO_STORE_HEADERS,
      });
    }

    const fallbackHeaders: Record<string, string> = {
      "Content-Type": fallbackRes.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": FALLBACK_CACHE_CONTROL,
      ETag: rawEtag,
    };
    const fallbackLength = fallbackRes.headers.get("content-length");
    if (fallbackLength) {
      fallbackHeaders["Content-Length"] = fallbackLength;
    }

    return new NextResponse(fallbackRes.body, {
      status: 200,
      headers: fallbackHeaders,
    });
  } catch (err) {
    if (err instanceof GDriveAuthError) {
      return new NextResponse(err.message, {
        status: 401,
        headers: NO_STORE_HEADERS,
      });
    }
    const message = err instanceof Error ? err.message : "Media Proxy Error";
    return new NextResponse(message, {
      status: 500,
      headers: NO_STORE_HEADERS,
    });
  }
}
