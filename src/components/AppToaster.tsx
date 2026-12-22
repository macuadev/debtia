"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeNotices, type Notice, type NoticeKind } from "@/lib/notify";

const AUTO_CLOSE_MS = 4500;

function NoticeIcon({ kind }: { kind: NoticeKind }) {
  if (kind === "success") {
    return (
      <svg className="ui-notice-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  if (kind === "error") {
    return (
      <svg className="ui-notice-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  return (
    <svg className="ui-notice-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function AppToaster() {
  const [items, setItems] = useState<Notice[]>([]);
  const scheduled = useRef(new Set<number>());

  useEffect(() => {
    return subscribeNotices((notice) => {
      setItems([notice]);
    });
  }, []);

  useEffect(() => {
    for (const item of items) {
      if (scheduled.current.has(item.id)) continue;
      scheduled.current.add(item.id);
      window.setTimeout(() => {
        scheduled.current.delete(item.id);
        setItems((current) => current.filter((entry) => entry.id !== item.id));
      }, AUTO_CLOSE_MS);
    }
  }, [items]);

  if (items.length === 0) return null;

  return (
    <div className="ui-notice-host">
      <div className="notifications-container" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`ui-notice ui-notice-${item.kind}`} role={item.kind === "error" ? "alert" : "status"}>
            <div className="ui-notice-row">
              <div className="ui-notice-icon-wrap">
                <NoticeIcon kind={item.kind} />
              </div>
              <div className="ui-notice-copy">
                <p className="ui-notice-heading">{item.title}</p>
                {item.description ? <p className="ui-notice-text">{item.description}</p> : null}
                <div className="ui-notice-actions">
                  <button
                    type="button"
                    className="ui-notice-dismiss"
                    onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
