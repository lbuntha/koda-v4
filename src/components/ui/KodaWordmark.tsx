import { useT } from "../../lib/i18n";

interface KodaWordmarkProps {
  className?: string;
  /** Use the white lettering on a dark surface in either app theme. */
  onDark?: boolean;
}

/** The name the artwork spells. */
const DRAWN = "Koda";

/** The logo with Koda's name, written as the app's language writes it. */
export function KodaWordmark({ className = "", onDark = false }: KodaWordmarkProps) {
  const { t } = useT();
  const name = t("brand.name");
  if (name !== DRAWN) return (
    <span className={`inline-flex h-8 shrink-0 items-center gap-2 ${className}`}>
      <img src="/favicon.svg" alt="" width={32} height={32} className="h-full w-auto rounded-lg" />
      <span className={`text-2xl font-bold leading-none ${onDark ? "text-white" : "text-slate-900 dark:text-white"}`}>{name}</span>
    </span>
  );
  return (
    <span className={`inline-flex h-8 shrink-0 ${className}`}>
      {!onDark && (
        <img
          src="/icons/koda-wordmark.svg"
          alt={name}
          width={250}
          height={74}
          className="block h-full w-auto dark:hidden"
        />
      )}
      <img
        src="/icons/koda-wordmark-light.svg"
        alt={name}
        width={250}
        height={74}
        className={`h-full w-auto ${onDark ? "block" : "hidden dark:block"}`}
      />
    </span>
  );
}
