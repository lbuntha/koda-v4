import { useState } from "react";
import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { UICard } from "../components/ui";
import { useT } from "../lib/i18n";
import { playSound } from "../utils/audio";
import type { Passage } from "./data/passage";
import { storyPictures } from "./keepsake";
import { isPhoto } from "./photos";
import { Picture } from "./Picture";
import { LibraryProgress } from "./progress";

/**
 * The end of a story: the child chooses the picture they liked best, and it
 * stands on their shelf. No right answer and no coins; it is only theirs.
 */
export function FavouritePicture({ book }: { book: Passage }) {
  const { t } = useT();
  const reduce = useReducedMotion();
  const pictures = storyPictures(book);
  const [liked, setLiked] = useState(() => LibraryProgress.get(book.id, book.rev)?.favourite ?? null);
  if (!pictures.length) return null;
  const choose = (picture: string) => {
    setLiked(picture);
    LibraryProgress.setFavourite(book.id, book.rev, picture);
    playSound("pop");
  };
  return (
    <UICard className="p-4 sm:p-5">
      <h2 className="text-lg font-extrabold text-ink">{t("library.favourite.title")}</h2>
      <p aria-live="polite" className={`text-sm font-semibold ${liked ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}`}>
        {t(liked ? "library.favourite.kept" : "library.favourite.how")}
      </p>
      <div className={`mt-3 grid gap-2 sm:gap-3 ${pictures.length === 2 || pictures.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3 sm:grid-cols-6"}`}>
        {pictures.map((picture, i) => {
          const on = picture === liked;
          return (
            <motion.button key={picture} type="button" aria-pressed={on} aria-label={t("library.favourite.picture", { n: i + 1 })} onClick={() => choose(picture)}
              animate={reduce ? undefined : { scale: on ? 1.04 : 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }}
              className={`relative aspect-square rounded-2xl border-4 bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${on ? "border-emerald-500" : "border-transparent hover:border-indigo-300"}`}>
              <span className="absolute inset-0 overflow-hidden rounded-xl"><Picture name={picture} fill={isPhoto(picture)} /></span>
              {on && <span className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-white ring-2 ring-surface"><Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /></span>}
            </motion.button>
          );
        })}
      </div>
    </UICard>
  );
}
