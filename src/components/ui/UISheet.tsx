import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, X } from "lucide-react";
import { translate } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";

/** Remembered on this device, so stepping to the next thing keeps the size. */
const WIDE_KEY = "koda_sheet_full_screen";
const readWide = () => {
  try { return localStorage.getItem(WIDE_KEY) === "1"; } catch { return false; }
};

/**
 * A panel from the right edge, over the page it was opened from: for working on
 * one thing in a long list without losing your place in it. The whole screen on
 * a phone, and on a computer too with the full screen button. The page behind is out of reach until it closes, and focus goes back
 * to what opened it.
 */
export const UISheet: React.FC<{
  label: string;
  onClose: () => void;
  /** Beside the close button. */
  actions?: React.ReactNode;
  header: React.ReactNode;
  children: React.ReactNode;
  /** Something else is open on top, so Escape is not for this panel. */
  covered?: boolean;
}> = ({ label, onClose, actions, header, children, covered = false }) => {
  const panel = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(readWide);
  const resize = () => {
    setWide(!wide);
    try { localStorage.setItem(WIDE_KEY, wide ? "0" : "1"); } catch { /* the size lasts until it closes */ }
  };
  const sizeLabel = translate(wide ? "common.exitFullScreen" : "common.fullScreen");
  // Lines stay a readable length on a wide screen.
  const column = wide ? "mx-auto w-full max-w-6xl" : "";
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const page = document.getElementById("root");
    page?.setAttribute("inert", "");
    panel.current?.focus();
    return () => {
      page?.removeAttribute("inert");
      opener?.focus?.();
    };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || covered || event.defaultPrevented) return;
      // A dialog opened from inside the panel closes itself.
      if (document.querySelectorAll('[aria-modal="true"]').length > 1) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [covered, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-950/50" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`absolute inset-y-0 right-0 flex w-full flex-col bg-canvas shadow-2xl outline-none ${wide ? "" : "max-w-[46rem] border-l border-line"}`}
      >
        <div className="shrink-0 border-b border-line bg-surface px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-6">
          <div className={`space-y-4 ${column}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">{actions}</div>
            <div className="flex items-center gap-1">
              {/* A phone already gives the panel the whole screen. */}
              <button type="button" onClick={resize} className={`${themeSystem.modal.close} !hidden !h-11 !w-11 md:!flex`} aria-label={sizeLabel} title={sizeLabel}>
                {wide ? <Minimize2 /> : <Maximize2 />}
              </button>
              <button type="button" onClick={onClose} className={`${themeSystem.modal.close} !h-11 !w-11`} aria-label={translate("common.close")}>
                <X />
              </button>
            </div>
          </div>
          {header}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6"><div className={column}>{children}</div></div>
      </div>
    </div>,
    document.body,
  );
};
