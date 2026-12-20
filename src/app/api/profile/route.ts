import { NextResponse } from "next/server";
import { getSessionUser, greetingName, normalizeDisplayName } from "@/lib/auth/session";
import { getStore } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const profile = await getStore().getProfile();
  return NextResponse.json({
    displayName: greetingName(profile.display_name, user.email),
  });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = (await request.json()) as { displayName?: unknown };
  if (typeof body.displayName !== "string") {
    return NextResponse.json({ error: "Nombre inválido" }, { status: 400 });
  }
  const parsed = normalizeDisplayName(body.displayName);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const profile = await getStore().updateDisplayName(parsed.name);
  return NextResponse.json({
    displayName: greetingName(profile?.display_name, user.email),
  });
}
