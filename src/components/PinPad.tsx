import { useEffect } from "react";
import { Delete } from "lucide-react";

import { PIN_LENGTH } from "../lib/familyPin";
import { useT } from "../lib/i18n";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/**
 * The family PIN on big keys, so a phone never opens its own keyboard over it.
 *
 * Choosing a PIN shows the digits, so once is enough: the parent sees what they
 * chose. Entering one hides them (`secret`), because a child is standing there.
 * A computer's own number keys work in both.
 */
export function PinPad({ value, onChange, disabled = false, secret = false, wrong = false }: {
  value: string;
  onChange(pin: string): void;
  disabled?: boolean;
  /** Dots instead of digits. */
  secret?: boolean;
  /** The last PIN was not right: the boxes turn red until the next digit. */
  wrong?: boolean;
}) {
  const { t } = useT();
  const add = (digit: number | string) => {
    if (!disabled && value.length < PIN_LENGTH) onChange(value + digit);
  };
  const erase = () => {
    if (!disabled) onChange(value.slice(0, -1));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (/^\d$/.test(event.key)) add(event.key);
      else if (event.key === "Backspace") erase();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const key = "grid h-14 squat:h-12 short:h-11 cursor-pointer place-items-center rounded-2xl bg-surface-muted text-2xl font-black text-ink transition hover:bg-violet-100 active:scale-95 disabled:opacity-50 dark:hover:bg-violet-950/60";
  return (
    <div className="mx-auto w-full max-w-xs short:flex short:max-w-xl short:items-center short:gap-6">
      <div className="flex justify-center gap-3" role="status" aria-label={t("pin.typed", { count: value.length })}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`grid h-16 w-14 squat:h-14 squat:w-12 short:h-14 short:w-12 place-items-center rounded-2xl border-2 text-3xl font-black text-ink ${
              wrong ? "border-rose-400" : i === value.length ? "border-violet-600" : "border-line"
            }`}
          >
            {secret && value[i] ? <span className="size-3.5 rounded-full bg-violet-600 dark:bg-violet-300" /> : value[i]}
          </span>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2.5 squat:mt-4 squat:gap-2 short:mt-0 short:flex-1 short:gap-2">
        {DIGITS.map((digit) => (
          <button key={digit} type="button" disabled={disabled} onClick={() => add(digit)} className={key}>
            {digit}
          </button>
        ))}
        <span />
        <button type="button" disabled={disabled} onClick={() => add(0)} className={key}>
          0
        </button>
        <button type="button" disabled={disabled} onClick={erase} aria-label={t("pin.erase")} className={key}>
          <Delete className="size-6" aria-hidden />
        </button>
      </div>
    </div>
  );
}
