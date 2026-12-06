import { localStore } from "@/lib/store/local";
import { supabaseStore } from "@/lib/store/supabase";
import { isLocalAuthEnabled, isVercel, useSupabase } from "@/lib/env";

export function getStore() {
  // Producción en Vercel: siempre Supabase si está configurado
  if (useSupabase() && !isLocalAuthEnabled()) {
    return supabaseStore;
  }
  if (isVercel() && !useSupabase()) {
    console.warn(
      "[Debtia] En Vercel falta SUPABASE_SERVICE_ROLE_KEY (o SUPABASE_SECRET_KEY). Usando store temporal en /tmp.",
    );
  }
  return localStore;
}

export function storageMode(): "local" | "supabase" {
  return useSupabase() && !isLocalAuthEnabled() ? "supabase" : "local";
}
