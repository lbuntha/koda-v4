interface KodaWordmarkProps {
  className?: string;
  /** Use the white lettering on a dark surface in either app theme. */
  onDark?: boolean;
}

export function KodaWordmark({ className = "", onDark = false }: KodaWordmarkProps) {
  return (
    <span className={`inline-flex h-8 shrink-0 ${className}`}>
      {!onDark && (
        <img
          src="/icons/koda-wordmark.svg"
          alt="Koda"
          width={250}
          height={74}
          className="block h-full w-auto dark:hidden"
        />
      )}
      <img
        src="/icons/koda-wordmark-light.svg"
        alt="Koda"
        width={250}
        height={74}
        className={`h-full w-auto ${onDark ? "block" : "hidden dark:block"}`}
      />
    </span>
  );
}
