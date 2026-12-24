import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    return NextResponse.json(await getStore().deleteHistory());
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo borrar el historial";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
