export function getServiceRoleKey(): string | undefined {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    undefined
  );
}

export function isVercel(): boolean {
  return process.env.VERCEL === "1";
}

/** Supabase listo para usar (URL + anon + service/secret). */
export function useSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      getServiceRoleKey(),
  );
}

/**
 * Auth local (cookie) solo en desarrollo.
 * En Vercel, si hay URL+anon de Supabase, usamos Auth de Supabase
 * (el filesystem serverless no sirve para data/db.json persistente).
 */
export function isLocalAuthEnabled(): boolean {
  if (isVercel()) {
    return !(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  }
  return !useSupabase() || process.env.FORCE_LOCAL_AUTH === "true";
}

export function getAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
  );
}
