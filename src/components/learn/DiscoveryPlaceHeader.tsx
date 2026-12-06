import type React from "react";
import { ArrowLeft } from "lucide-react";
import { useT } from "../../lib/i18n";
import { UIButton } from "../ui";

/**
 * The top of a place inside Discovery — Math, Rebus Rush, Word Guess, a
 * language course — so every place reads the same under the chips: its name,
 * one line about it, and on the right anything the place itself offers
 * (How to play). The chips are the way between places, so a place's first
 * screen has no Back of its own; a deeper screen passes `onBack`, and every
 * Back looks like this one.
 */
export function DiscoveryPlaceHeader({
  title,
  subtitle,
  actions,
  onBack,
  backLabel,
  titleLang,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  titleLang?: string;
}) {
  return (
    <div className="space-y-2">
      {onBack && <DiscoveryBack onClick={onBack} label={backLabel} />}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 lang={titleLang} className="text-lg font-bold leading-tight text-ink">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </div>
  );
}

/** The one Back inside Discovery: an arrow and a word, never an arrow alone. */
export function DiscoveryBack({ onClick, label }: { onClick: () => void; label?: string }) {
  const { t } = useT();
  return (
    <UIButton variant="ghost" size="sm" icon={<ArrowLeft />} onClick={onClick} className="-ml-2">
      {label ?? t("reader.back")}
    </UIButton>
  );
}
