export type NoticeKind = "success" | "error" | "warning" | "info";

export type Notice = {
  id: number;
  kind: NoticeKind;
  title: string;
  description?: string;
};

type Listener = (notice: Notice) => void;

let nextId = 1;
const listeners = new Set<Listener>();
const pending: Notice[] = [];

export function notify(kind: NoticeKind, title: string, description?: string) {
  const notice: Notice = { id: nextId++, kind, title, description };
  if (listeners.size === 0) {
    pending.push(notice);
    return;
  }
  listeners.forEach((listener) => listener(notice));
}

export const notices = {
  success: (title: string, description?: string) => notify("success", title, description),
  error: (title: string, description?: string) => notify("error", title, description),
  warning: (title: string, description?: string) => notify("warning", title, description),
  info: (title: string, description?: string) => notify("info", title, description),
};

export function subscribeNotices(listener: Listener) {
  listeners.add(listener);
  if (pending.length > 0) {
    const queued = pending.splice(0);
    queued.forEach(listener);
  }
  return () => {
    listeners.delete(listener);
  };
}
