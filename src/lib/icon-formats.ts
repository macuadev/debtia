export const ICON_MAX_BYTES = 1024 * 1024;

export const ICON_MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  gif: "image/gif",
  ico: "image/x-icon",
  bmp: "image/bmp",
};

export const ICON_ACCEPT =
  ".png,.jpg,.jpeg,.webp,.svg,.gif,.ico,.bmp,image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/x-icon,image/vnd.microsoft.icon,image/bmp";

export function normalizeIconExt(filename: string, mimeType: string): string | null {
  const fromName = filename.split(".").pop()?.toLowerCase() ?? "";
  if (fromName in ICON_MIME_BY_EXT) return fromName === "jpeg" ? "jpg" : fromName;

  const byMime: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "image/gif": "gif",
    "image/x-icon": "ico",
    "image/vnd.microsoft.icon": "ico",
    "image/bmp": "bmp",
  };
  return byMime[mimeType] ?? null;
}

export function resolveIconMime(ext: string, mimeType: string): string {
  return ICON_MIME_BY_EXT[ext] || mimeType || "application/octet-stream";
}
