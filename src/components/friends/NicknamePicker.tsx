import { useState } from "react";
import { Check, Pencil, Shuffle } from "lucide-react";
import { useT } from "../../lib/i18n";
import { hasDigitRun, isPicked, nicknameChoices } from "../../lib/nicknames";

/** Whether the server will take this name; strangers only ever see a picked one. */
export const nicknameOk = (name: string, pickedOnly = false): boolean => {
  const trimmed = name.trim();
  return trimmed.length >= 2 && trimmed.length <= 24 && !trimmed.includes("@") && !hasDigitRun(trimmed) && (!pickedOnly || isPicked(trimmed));
};

const link = "inline-flex min-h-8 items-center gap-1 text-xs font-bold text-violet-700 hover:underline dark:text-violet-300";

/** The name other children see: six picked names, or, for friends only, one the parent types. */
export function NicknamePicker({ value, onChange, pickedOnly = false }: {
  value: string;
  onChange(name: string): void;
  pickedOnly?: boolean;
}) {
  const { t } = useT();
  const [choices, setChoices] = useState(() => {
    const fresh = nicknameChoices(6);
    return isPicked(value) && !fresh.includes(value) ? [value, ...fresh.slice(0, 5)] : fresh;
  });
  const [wantsTyping, setTyping] = useState(Boolean(value) && !isPicked(value));
  const typing = wantsTyping && !pickedOnly;
  const digits = hasDigitRun(value);

  return (
    <fieldset className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-bold text-ink">{t("leaderboard.pickName")}</legend>
        {!typing && (
          <button type="button" onClick={() => setChoices(nicknameChoices(6))} className={link}>
            <Shuffle className="size-3.5" aria-hidden="true" /> {t("leaderboard.moreNames")}
          </button>
        )}
      </div>
      <p className="text-xs text-muted">{t("leaderboard.pickNameHint")}</p>
      {typing ? (
        <div>
          <input
            aria-label={t("leaderboard.nickname")}
            aria-describedby="nickname-hint"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            maxLength={24}
            placeholder={t("leaderboard.exampleStarfox")}
            aria-invalid={Boolean(value.trim()) && !nicknameOk(value)}
            className="w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-base text-ink outline-none focus:border-violet-500"
          />
          <p id="nickname-hint" className={`mt-1 text-xs ${digits ? "font-semibold text-rose-600" : "text-muted"}`}>
            {t(digits ? "leaderboard.noNumbers" : "leaderboard.typedHint")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("leaderboard.pickName")}>
          {choices.map((choice) => {
            const on = value === choice;
            return (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange(choice)}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 px-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${on ? "border-violet-600 bg-violet-600 text-white" : "border-line bg-surface text-ink hover:border-violet-300"}`}
              >
                {on && <Check className="size-4 shrink-0" aria-hidden="true" />}
                <span className="truncate">{choice}</span>
              </button>
            );
          })}
        </div>
      )}
      {!pickedOnly && (
        <button
          type="button"
          className={link}
          onClick={() => {
            if (typing) onChange(choices[0]);
            setTyping(!typing);
          }}
        >
          {typing ? <Shuffle className="size-3.5" aria-hidden="true" /> : <Pencil className="size-3.5" aria-hidden="true" />}
          {t(typing ? "leaderboard.usePicked" : "leaderboard.typeOwn")}
        </button>
      )}
    </fieldset>
  );
}
