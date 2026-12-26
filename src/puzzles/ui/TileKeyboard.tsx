import React, { useState } from "react";
import { Check, Delete } from "lucide-react";
import { UIButton, UITabs } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { makeRng } from "../../rebus/rng";
import type { PuzzleLang } from "../types";
import { tileLabel, type TileState } from "../wordGuess";
import { TILE_TONE } from "./WordTiles";

/**
 * The keys a child guesses with.
 *
 * Two ways in. **Easy tiles** shows only about ten: the word's own tiles and a
 * few that do not belong — enough to think about, few enough for a six-year-old
 * who cannot yet find ្ម among sixty keys. **All letters** is the real thing:
 * English as a keyboard, Khmer in three trays (consonants, feet, vowels) the
 * way a Khmer class sorts them.
 */

export const KM_CONSONANTS = "ក ខ គ ឃ ង ច ឆ ជ ឈ ញ ដ ឋ ឌ ឍ ណ ត ថ ទ ធ ន ប ផ ព ភ ម យ រ ល វ ស ហ ឡ អ ឥ ឧ ឪ ឯ ឱ".split(" ");
export const KM_FEET = "ក ខ គ ឃ ង ច ឆ ជ ឈ ញ ដ ឋ ឌ ឍ ណ ត ថ ទ ធ ន ប ផ ព ភ ម យ រ ល វ ស ហ អ".split(" ").map((c) => `្${c}`);
export const KM_VOWELS = "ា ិ ី ឹ ឺ ុ ូ ួ ើ ឿ ៀ េ ែ ៃ ោ ៅ ំ ាំ ុំ ះ ុះ េះ ោះ ់ ៈ".split(" ");
const EN_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

/** The easy set: the word's tiles plus look-alikes from the same trays, shuffled the same way every time for this word. */
export function easyTiles(answer: readonly string[], lang: PuzzleLang, seed: string): string[] {
  const rng = makeRng(seed);
  const trays = lang === "km" ? [KM_CONSONANTS.slice(0, 33), KM_FEET, KM_VOWELS] : [[..."abcdefghijklmnopqrstuvwxyz"]];
  const out = new Set(answer);
  const target = Math.min(answer.length + 6, 12);
  let guard = 0;
  while (out.size < target && guard++ < 200) {
    const tray = trays[out.size % trays.length];
    out.add(tray[Math.floor(rng() * tray.length)]);
  }
  const list = [...out];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export interface TileKeyboardProps {
  lang: PuzzleLang;
  easy: string[];
  states: ReadonlyMap<string, TileState>;
  mode: "easy" | "all";
  onTile(tile: string): void;
  onDelete(): void;
  onCheck(): void;
  canDelete: boolean;
  canCheck: boolean;
  /** The hint button, beside Delete and Check. */
  hint?: React.ReactNode;
}

export const TileKeyboard: React.FC<TileKeyboardProps> = ({ lang, easy, states, mode, onTile, onDelete, onCheck, canDelete, canCheck, hint }) => {
  const { t } = useT();
  const [tray, setTray] = useState(0);
  const trays = [
    { label: t("wordGuess.trayConsonants"), keys: KM_CONSONANTS },
    { label: t("wordGuess.trayFeet"), keys: KM_FEET },
    { label: t("wordGuess.trayVowels"), keys: KM_VOWELS },
  ];

  /* Easy tiles that are not in the word step out of the game, so each guess leaves less to choose from. */
  const key = (tile: string) => {
    const s = states.get(tile);
    return (
      <button
        key={tile}
        type="button"
        data-tile
        disabled={mode === "easy" && s === "absent"}
        onClick={() => onTile(tile)}
        aria-label={s ? `${tile}, ${t(`wordGuess.state.${s}`)}` : tile}
        className={`grid min-w-0 flex-1 place-items-center rounded-xl border-2 font-black transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          mode === "easy" ? "h-14 max-w-20 text-2xl squat:h-12 short:h-11" : "h-12 text-xl"
        } ${s ? `${TILE_TONE[s]} ${s === "absent" ? "opacity-40" : ""}` : "border-line bg-surface text-ink hover:border-indigo-300"} ${lang === "en" ? "uppercase" : ""}`}
      >
        {tileLabel(tile, lang)}
      </button>
    );
  };
  const row = (tiles: readonly string[]) => <div key={tiles.join("")} className="flex justify-center gap-1.5">{tiles.map(key)}</div>;
  /* Two even rows, never one letter left alone on a line. */
  const half = Math.ceil(easy.length / 2);

  return (
    <div className="space-y-3" role="group" aria-label={t("wordGuess.keysLabel")}>
      {lang === "km" && mode === "all" && <UITabs label={t("wordGuess.keysLabel")} className="justify-center" items={trays.map((x, i) => ({ id: String(i), label: x.label }))} value={String(tray)} onChange={(id) => setTray(Number(id))} />}
      {mode === "easy" ? (
        <div className="space-y-1.5">{[easy.slice(0, half), easy.slice(half)].map(row)}</div>
      ) : lang === "km" ? (
        <div className="grid grid-cols-9 gap-1 [&>button]:h-10 [&>button]:text-lg sm:[&>button]:h-11">{trays[tray].keys.map(key)}</div>
      ) : (
        <div className="space-y-1.5 [&>div]:gap-1">{EN_ROWS.map((keys) => row([...keys]))}</div>
      )}

      <div className="flex gap-2">
        {hint}
        <UIButton variant="outline" size="lg" icon={<Delete />} aria-label={t("wordGuess.delete")} disabled={!canDelete} onClick={onDelete} />
        {/* Pressed too early it says what is missing, so it is quiet rather than dead. */}
        <UIButton size="lg" icon={<Check />} aria-disabled={!canCheck} className={`min-w-0 flex-1 ${canCheck ? "" : "opacity-50"}`} onClick={onCheck}>
          {t("wordGuess.check")}
        </UIButton>
      </div>
    </div>
  );
};
