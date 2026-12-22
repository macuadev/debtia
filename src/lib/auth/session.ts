import { cache } from "react";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { isLocalAuthEnabled } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const SESSION_COOKIE = "mis_deudas_session";

function secret() {
  return process.env.SESSION_SECRET || "mis-deudas-dev-secret-change-me";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  mode: "local" | "supabase";
};

function nameFromEmail(email: string) {
  const local = email.split("@")[0]?.trim();
  if (!local) return "Usuario";
  return local.charAt(0).toUpperCase() + local.slice(1);
}

export function greetingName(displayName: string | null | undefined, email: string) {
  const name = displayName?.trim() ?? "";
  if (name && !name.includes("@") && name.toLowerCase() !== email.trim().toLowerCase()) {
    return name;
  }
  return nameFromEmail(email);
}

export function normalizeDisplayName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return { error: "Escribí un nombre." };
  if (name.length > 40) return { error: "El nombre puede tener hasta 40 caracteres." };
  if (name.includes("@")) return { error: "Usá un nombre, no un correo." };
  return { name };
}

export function requestIsHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  if (process.env.VERCEL === "1") return true;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

function localSessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}

function buildLocalSessionValue(email: string) {
  const payload = Buffer.from(
    JSON.stringify({
      id: "local-user",
      email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function applyLocalSessionCookie(res: NextResponse, email: string, request: Request) {
  res.cookies.set(SESSION_COOKIE, buildLocalSessionValue(email), localSessionCookieOptions(requestIsHttps(request)));
  return res;
}

export function clearLocalSessionCookie(res: NextResponse, request: Request) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: requestIsHttps(request),
    path: "/",
    maxAge: 0,
  });
  return res;
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isLocalAuthEnabled()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const email = data.user.email ?? "";
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", data.user.id)
      .maybeSingle();
    return {
      id: data.user.id,
      email,
      displayName: greetingName(profile?.display_name, email),
      mode: "supabase",
    };
  }

  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    id: string;
    email: string;
    exp: number;
  };
  if (decoded.exp < Date.now()) return null;
  const { localStore } = await import("@/lib/store/local");
  const profile = await localStore.getProfile();
  return {
    id: decoded.id,
    email: decoded.email,
    displayName: greetingName(profile.display_name, decoded.email),
    mode: "local",
  };
});

export async function setLocalSession(email: string) {
  const jar = await cookies();
  const headerStore = await import("next/headers").then((mod) => mod.headers());
  const forwarded = headerStore.get("x-forwarded-proto");
  const secure = forwarded ? forwarded.split(",")[0]?.trim() === "https" : false;
  jar.set(SESSION_COOKIE, buildLocalSessionValue(email), localSessionCookieOptions(secure));
}

export async function clearLocalSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export function verifyLocalCredentials(email: string, password: string): boolean {
  const expectedEmail = process.env.LOCAL_AUTH_EMAIL || "mauri@local";
  const expectedPassword = process.env.LOCAL_AUTH_PASSWORD || "deudas123";
  return email.trim().toLowerCase() === expectedEmail.toLowerCase() && password === expectedPassword;
}
