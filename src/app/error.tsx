"use client";

import { useEffect } from "react";
import { notices } from "@/lib/notify";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    notices.action(
      "No se pudo cargar la pantalla",
      error.message || "Error de carga",
      "Reintentar",
      reset,
    );
  }, [error, reset]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4">
      <button type="button" onClick={reset} className="ui-btn ui-btn-primary">
        Reintentar
      </button>
    </div>
  );
}
