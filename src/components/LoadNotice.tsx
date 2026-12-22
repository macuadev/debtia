"use client";

import { useEffect } from "react";
import { notices } from "@/lib/notify";

export function LoadNotice({ title, description }: { title: string; description?: string }) {
  useEffect(() => {
    notices.promise(
      async () => {
        throw new Error(description || title);
      },
      {
        loading: "Cargando datos",
        success: "Datos cargados",
        error: title,
      },
    ).catch(() => undefined);
  }, [title, description]);
  return null;
}
