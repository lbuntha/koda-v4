import React, { useEffect, useRef, useState } from "react";
import { themeSystem } from "../../lib/themeSystem";
import { UIArtIcon } from "../ui/UIArtIcon";
import { translate } from "../../lib/i18n";
import { NotificationsPanel, useNotifications } from "./NotificationsList";

/**
 * The bell in the app's top bar: a dot when something is new, and the list
 * (NotificationsPanel, shared with Koda's room) dropping down under it.
 */
export const NotificationsBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { unread } = useNotifications();
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClickAway = (event: MouseEvent) => {
      if (!holder.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, [open]);

  return (
    <div className="relative" ref={holder}>
      <button
        onClick={() => setOpen((was) => !was)}
        aria-label={unread ? translate("admin.notificationsBell.notificationsUnreadUnread", { unread: unread }) : translate("admin.notificationsBell.notifications")}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <UIArtIcon id="kit-bell" className="h-5 w-5" />
        {unread > 0 && (
          /* A dot, not a number: a badge reading "23" on a screen a child may be looking at is a demand rather than a note. */
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-surface" />
        )}
      </button>

      {open && (
        <div className={`absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] ${themeSystem.card("default", "p-0 overflow-hidden")}`}>
          <NotificationsPanel onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
};
