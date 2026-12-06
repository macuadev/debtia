import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { createAdminClient } from "@/lib/supabase/server";
import { useSupabase } from "@/lib/env";
import {
  ICON_MAX_BYTES,
  normalizeIconExt,
  resolveIconMime,
} from "@/lib/icon-formats";

export { ICON_ACCEPT, ICON_MAX_BYTES } from "@/lib/icon-formats";

export async function uploadDebtIcon(params: {
  userId: string;
  itemId: string;
  filename: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<string> {
  const ext = normalizeIconExt(params.filename, params.mimeType);
  if (!ext) {
    throw new Error("Formato no soportado. Usá PNG, JPG, WEBP, SVG, GIF, ICO o BMP.");
  }
  if (params.bytes.byteLength > ICON_MAX_BYTES) {
    throw new Error("El archivo supera 1 MB.");
  }

  const mime = resolveIconMime(ext, params.mimeType);
  const objectName = `${params.userId}/${params.itemId}-${Date.now()}.${ext}`;

  if (useSupabase()) {
    const admin = createAdminClient();
    const { error } = await admin.storage.from("debt-icons").upload(objectName, params.bytes, {
      contentType: mime,
      upsert: true,
    });
    if (error) throw new Error(error.message);
    const { data } = admin.storage.from("debt-icons").getPublicUrl(objectName);
    return data.publicUrl;
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "debt-icons", params.userId);
  await mkdir(uploadsDir, { recursive: true });
  const fileName = `${params.itemId}-${Date.now()}.${ext}`;
  await writeFile(path.join(uploadsDir, fileName), params.bytes);
  return `/uploads/debt-icons/${params.userId}/${fileName}`;
}
