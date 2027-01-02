import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { UIButton } from "./ThemeUI";

/** A bar that floats over the foot of the page: what can be done with the rows picked above it. */
export const UIFloatingBar: React.FC<{ children: React.ReactNode; label: string; role?: "toolbar" | "status"; className?: string }> = ({ children, label, role = "toolbar", className = "z-30" }) =>
  createPortal(
    <div className={`pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] flex justify-center px-3 rail:bottom-6 ${className}`}>
      <div role={role} aria-label={role === "toolbar" ? label : undefined} className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-2xl border-2 border-indigo-200 bg-surface px-4 py-3 text-sm font-bold text-ink shadow-2xl dark:border-indigo-800">
        {children}
      </div>
    </div>,
    document.body,
  );

/** Says what just happened and offers to take it back. Goes by itself after a few seconds. */
export const UIUndoToast: React.FC<{ message: string; actionLabel?: string; onAction?: () => void; onDone: () => void; seconds?: number }> = ({ message, actionLabel, onAction, onDone, seconds = 8 }) => {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timer = setTimeout(() => done.current(), seconds * 1000);
    return () => clearTimeout(timer);
  }, [message, seconds]);
  return (
    <UIFloatingBar label={message} role="status" className="z-[60]">
      <span className="min-w-0">{message}</span>
      {onAction && <UIButton size="sm" variant="secondary" onClick={onAction}>{actionLabel}</UIButton>}
    </UIFloatingBar>
  );
};
