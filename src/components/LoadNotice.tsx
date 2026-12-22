"use client";

import { useEffect } from "react";
import { notices } from "@/lib/notify";

export function LoadNotice({ title, description }: { title: string; description?: string }) {
  useEffect(() => {
    notices.error(title, description);
  }, [title, description]);
  return null;
}
