import React from "react";
import { Loader2 } from "lucide-react";
import { useT } from "../../lib/i18n";

export type SpinnerSize = "sm" | "md" | "lg" | "xl";

const SIZES: Record<SpinnerSize, string> = {
  sm: "w-4 h-4",
  md: "w-6 h-6",
  lg: "w-9 h-9",
  xl: "w-12 h-12",
};

export interface UISpinnerProps {
  size?: SpinnerSize;
  className?: string;
  /** Announced to screen readers; also the visible caption on the loader shells. */
  label?: string;
}

/** Compact logo for panel waits. Button spinners inherit their control's colour. */
export const UISpinner: React.FC<UISpinnerProps> = ({
  size = "md",
  className = "",
  label = "Loading",
}) => (
  <img
    src="/koda-loading.svg"
    alt=""
    role="status"
    aria-label={label}
    className={`${SIZES[size]} ${className}`}
  />
);

export interface UILoaderProps {
  label?: string;
  size?: SpinnerSize;
  className?: string;
}

const LOGO_SIZES = { sm: 40, md: 52, lg: 64, xl: 80 };

/** One status and one animated mark for page, overlay and scene transitions. */
export function KodaLoading({ label, size = "lg" }: Pick<UILoaderProps, "label" | "size">) {
  const { t } = useT();
  const caption = t("world.loading") + "…";
  return (
    <div role="status" aria-label={label || caption} className="flex flex-col items-center gap-3">
      <img src="/koda-loading.svg" alt="" width={LOGO_SIZES[size]} height={LOGO_SIZES[size]} className="drop-shadow-md" />
      <span className="text-sm font-semibold text-violet-800 dark:text-violet-200">{caption}</span>
    </div>
  );
}

/**
 * Fills the content area while a view loads. Sized to hold its own vertical space
 * so the layout does not jump when the content arrives.
 */
export const UIPageLoader: React.FC<UILoaderProps> = ({
  label,
  size = "lg",
  className = "",
}) => (
  <div
    className={`flex-1 min-h-[60vh] w-full flex flex-col items-center justify-center gap-3 ${className}`}
  >
    <KodaLoading size={size} label={label} />
  </div>
);

export interface UIOverlayLoaderProps extends UILoaderProps {
  isOpen: boolean;
}

/**
 * Covers content that is being refreshed in place, keeping it visible underneath
 * so the user does not lose their bearings mid-update.
 */
export const UIOverlayLoader: React.FC<UIOverlayLoaderProps> = ({
  isOpen,
  label,
  size = "lg",
  className = "",
}) => {
  if (!isOpen) return null;

  return (
    <div
      className={`absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-white/75 dark:bg-slate-950/75 backdrop-blur-sm ${className}`}
    >
      <KodaLoading size={size} label={label} />
    </div>
  );
};

/** Inline spinner for buttons — inherits the button's text color. */
export const UIButtonSpinner: React.FC<{ className?: string }> = ({ className = "" }) => (
  <Loader2 role="status" aria-label="Loading" className={`w-4 h-4 animate-spin ${className}`} />
);
