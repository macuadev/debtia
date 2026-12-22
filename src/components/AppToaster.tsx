"use client";

import { Toaster } from "sileo";
import "sileo/styles.css";

export function AppToaster() {
  return <Toaster position="top-center" theme="dark" options={{ position: "top-center", duration: 4500 }} />;
}
