import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { uploadDebtIcon } from "@/lib/icons";
import { getStore } from "@/lib/store";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const itemId = String(form.get("itemId") || "").trim();

  if (!itemId) {
    return NextResponse.json({ error: "Falta el id de la deuda" }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Subí un archivo de imagen" }, { status: 400 });
  }

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const iconUrl = await uploadDebtIcon({
      userId: user.id,
      itemId,
      filename: file.name || "icon.png",
      mimeType: file.type || "",
      bytes,
    });
    const item = await getStore().updateMonthItem(itemId, { icon_url: iconUrl });
    return NextResponse.json({ iconUrl, item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo subir el icono";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { itemId?: string } | null;
  const itemId = String(body?.itemId || "").trim();
  if (!itemId) {
    return NextResponse.json({ error: "Falta el id de la deuda" }, { status: 400 });
  }

  try {
    const item = await getStore().updateMonthItem(itemId, { icon_url: null });
    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo quitar el icono";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
