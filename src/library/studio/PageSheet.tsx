import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { hasSpaceAfter, sentenceText, tokenizeSentence, withSpaceAfter } from "../data/text";
import { layoutBook, pageDesign, pagePicture, pageText } from "../bookLayout";
import { PAGE_TEXT_SIZES } from "../data/passage";
import { Picture } from "../Picture";
import { UIButton, UITextarea } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { KHMER, type Draft } from "./questions/shared";

/**
 * One page of a book as a child meets it: its picture and its words. In the
 * editor a sentence is changed by pressing it, where it stands.
 */

export const SERIF = "font-['Iowan_Old_Style','Palatino_Linotype','Book_Antiqua',Georgia,'Times_New_Roman',serif]";
/** The words of a book in their own script, large enough to read from a chair. */
export const bookFont = (language: Draft["language"]) => (language === "km" ? `${KHMER} leading-[1.9]` : `${SERIF} leading-relaxed`);

/** One sentence with new words, split again the way its language is. Its recording no longer says it, so that goes. */
export function withSentence(draft: Draft, id: string, typed: string): Draft | null {
  const entered = typed.trim();
  const old = draft.sentences.find((s) => s.id === id);
  if (!old || !entered) return null;
  const km = draft.language === "km";
  // The spaces an author types in Khmer are ones children should see.
  const chunks = entered.split(/\s+/u);
  const words = km ? chunks.flatMap((chunk, i) => {
    const tokens = tokenizeSentence(chunk, "km");
    if (tokens.length > 1 && tokens[0] === "«") tokens.splice(0, 2, "«" + tokens[1]);
    if (tokens.length && i < chunks.length - 1) tokens[tokens.length - 1] = withSpaceAfter(tokens[tokens.length - 1], true);
    return tokens;
  }) : tokenizeSentence(entered, "en");
  const text = sentenceText(words, draft.language);
  if (!text || text.length > 400 || text === old.text.trimEnd()) return null;
  return { ...draft, sentences: draft.sentences.map((s) => (s.id === id ? { ...s, text, words, audio: undefined, audioCues: undefined } : s)) };
}

const SIZE = { A: 1.5, B: 1.35 } as Record<string, number>;

export function PageSheet({ draft, page, onSentence, onRemove, onPicture }: {
  draft: Draft;
  /** 0 is the cover. */
  page: number;
  /** Given in the editor: what a sentence should say now. */
  onSentence?(id: string, text: string): void;
  /** Take the sentence out of the book. */
  onRemove?(id: string): void;
  onPicture?(): void;
}) {
  const { t } = useT();
  const [open, setOpen] = useState<{ id: string; text: string } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setOpen(null), [page, draft.id]);
  useEffect(() => box.current?.focus(), [open?.id]);
  const font = bookFont(draft.language);
  const frame = "min-h-72 overflow-hidden rounded-3xl border border-line bg-surface shadow-sm";

  if (page === 0) {
    return (
      <div className={`${frame} grid sm:grid-cols-2`}>
        <span className="relative block aspect-[4/3] w-full bg-play-sky sm:aspect-auto sm:min-h-80"><Picture name={draft.picture} className="p-3" whole /></span>
        <div className="grid content-center gap-3 p-6">
          <p lang={draft.language} className={`text-3xl font-bold text-ink [overflow-wrap:anywhere] ${font}`}>{draft.title}</p>
          {draft.learningTakeaway && (
            <p className="text-sm text-muted"><b>{t("studio.desk.learn")}</b> <span lang={draft.language} className={draft.language === "km" ? KHMER : ""}>{draft.learningTakeaway}</span></p>
          )}
        </div>
      </div>
    );
  }

  const sentences = layoutBook(draft).story[page - 1];
  if (!sentences) return null;
  const picture = pagePicture(sentences, draft);
  const text = pageText(sentences);
  const design = pageDesign(sentences);
  const beside = picture.at === "left" || picture.at === "right";
  const spaced = draft.language === "km" ? "" : " ";
  const size = `${(SIZE[draft.band] ?? 1.2) * Math.min(PAGE_TEXT_SIZES[text.size], 1.6)}rem`;
  const art = picture.key ? (
    <span className={`relative block w-full bg-play-sky ${beside ? "aspect-[4/3] sm:aspect-auto sm:min-h-80" : "aspect-[2/1] sm:aspect-auto sm:h-[min(22rem,40vh)]"}`}><Picture name={picture.key} className="p-3" whole /></span>
  ) : onPicture && picture.how !== "none" ? (
    <button type="button" onClick={onPicture} className={`grid w-full place-items-center gap-1 border-dashed border-line bg-surface-muted p-6 text-sm font-bold text-muted hover:text-indigo-700 dark:hover:text-indigo-300 ${beside ? "min-h-44" : "min-h-36"}`}>
      <ImagePlus className="h-7 w-7" aria-hidden="true" />{t("studio.desk.addPicture")}
    </button>
  ) : null;
  const after = picture.at === "bottom" || picture.at === "right";

  return (
    <div className={`${frame} ${beside && art ? "grid sm:grid-cols-2" : ""}`}>
      {!after && art}
      <div className={`p-6 text-ink sm:p-8 ${{ left: "text-left", center: "text-center", right: "text-right" }[text.align]}`}>
        {design.heading && <p className="mb-2 text-xl font-bold">{design.heading}</p>}
        <div lang={draft.language} className={`[overflow-wrap:anywhere] ${font}`} style={{ fontSize: size }}>
          {sentences.map(({ sentence: s }) => onSentence ? (
            open?.id === s.id ? (
              <span key={s.id} className="my-2 grid gap-2 text-left font-sans text-base">
                <UITextarea ref={box} aria-label={t("studio.review.sentenceText")} rows={3} maxLength={400} lang={draft.language} className={font} value={open.text}
                  onChange={(e) => setOpen({ id: s.id, text: e.target.value })}
                  onKeyDown={(e) => { if (e.key === "Escape") setOpen(null); }} />
                <span className="flex flex-wrap gap-2">
                  <UIButton type="button" size="sm" disabled={!open.text.trim()} onClick={() => { onSentence(s.id, open.text); setOpen(null); }}>{t("common.done")}</UIButton>
                  <UIButton type="button" size="sm" variant="secondary" onClick={() => setOpen(null)}>{t("common.cancel")}</UIButton>
                  {onRemove && <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" onClick={() => { setOpen(null); onRemove(s.id); }}>{t("studio.publish.delete")}</UIButton>}
                </span>
                {s.audio && <span className="text-sm text-muted">{t("studio.review.sentenceAudioNotice")}</span>}
              </span>
            ) : (
              <button key={s.id} type="button" title={t("studio.review.editSentence")} onClick={() => setOpen({ id: s.id, text: s.text })}
                className="inline rounded-lg text-inherit [text-align:inherit] hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-950">
                {s.text}{spaced || (hasSpaceAfter(s.text) ? " " : "")}
              </button>
            )
          ) : <span key={s.id}>{s.text}{spaced}</span>)}
        </div>
      </div>
      {after && art}
    </div>
  );
}
