import { NextResponse } from "next/server";
import { clearLocalSessionCookie } from "@/lib/auth/session";
import { isLocalAuthEnabled } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  if (!isLocalAuthEnabled()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const res = NextResponse.json({ ok: true });
  return clearLocalSessionCookie(res);
}
