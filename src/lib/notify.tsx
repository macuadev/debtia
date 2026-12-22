"use client";

import type { ReactNode } from "react";
import { sileo } from "sileo";

export type NoticeKind = "success" | "error" | "warning" | "info";

const POSITION = "top-center" as const;

function NoticeIcon({ kind }: { kind: NoticeKind | "loading" | "action" }) {
  const path =
    kind === "success"
      ? "M20 6 9 17l-5-5"
      : kind === "error"
        ? "M18 6 6 18M6 6l12 12"
        : kind === "warning"
          ? "M12 9v4m0 4h.01M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"
          : kind === "action"
            ? "M5 12h14M13 6l6 6-6 6"
            : kind === "loading"
              ? "M12 3a9 9 0 1 1-6.4 2.6"
              : "M12 16v-4m0-4h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z";

  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function options(kind: NoticeKind | "loading" | "action", title: string, description?: ReactNode) {
  return {
    title,
    description,
    position: POSITION,
    duration: kind === "loading" ? null : 4500,
    icon: <NoticeIcon kind={kind} />,
  };
}

export function notify(kind: NoticeKind, title: string, description?: string) {
  sileo[kind](options(kind, title, description));
}

export function noticeAction(
  title: string,
  description: string | undefined,
  buttonTitle: string,
  onClick: () => void,
) {
  sileo.action({
    ...options("action", title, description),
    button: { title: buttonTitle, onClick },
  });
}

export async function noticePromise<T>(
  work: () => Promise<T>,
  copy: {
    loading: string;
    success: string | ((data: T) => string);
    error: string | ((err: unknown) => string);
    warning?: (data: T) => string | null;
    description?: string | ((data: T) => string | undefined);
  },
): Promise<T> {
  let warningTitle: string | null = null;
  try {
    const data = await sileo.promise(work, {
      position: POSITION,
      loading: options("loading", copy.loading),
      success: (result) => {
        warningTitle = copy.warning?.(result) ?? null;
        const title = typeof copy.success === "function" ? copy.success(result) : copy.success;
        const description =
          typeof copy.description === "function" ? copy.description(result) : copy.description;
        return options("success", title, description);
      },
      error: (err) => {
        const title = typeof copy.error === "function" ? copy.error(err) : copy.error;
        const description = err instanceof Error && err.message !== title ? err.message : undefined;
        return options("error", title, description);
      },
    });
    if (warningTitle) notify("warning", warningTitle);
    return data;
  } catch (err) {
    throw err;
  }
}

export const notices = {
  success: (title: string, description?: string) => notify("success", title, description),
  error: (title: string, description?: string) => notify("error", title, description),
  warning: (title: string, description?: string) => notify("warning", title, description),
  info: (title: string, description?: string) => notify("info", title, description),
  action: noticeAction,
  promise: noticePromise,
};
