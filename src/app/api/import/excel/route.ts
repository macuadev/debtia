import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { parseExcelBuffer } from "@/lib/excel-import";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulario inválido" }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Subí un archivo Excel (.xlsx)" }, { status: 400 });
  }

  const name = file.name.toLowerCase();
  if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
    return NextResponse.json({ error: "Solo se aceptan .xlsx o .xls" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "El archivo supera 15 MB" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let parsed;
  try {
    parsed = parseExcelBuffer(buffer, {
      userId: user.id,
      email: user.email ?? undefined,
      displayName: user.email?.split("@")[0],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error al leer Excel";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  if (!parsed.months) {
    return NextResponse.json(
      { error: "No se encontraron hojas de mes (ej. Dic-2026) en el Excel" },
      { status: 400 },
    );
  }

  try {
    const stats = await getStore().replaceFromImport(parsed.db);
    return NextResponse.json({
      ok: true,
      sheets: parsed.sheets,
      ...stats,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error al guardar";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
