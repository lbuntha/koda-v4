import React from "react";
import { LetterWord, Picture, SquarePicture } from "../../kit/early/Picture";
import type { Art, Look } from "./questions";

/** Pictures that need the whole width of the board. */
export const isWide = (art: Art): boolean => art.kind === "sentence" || art.kind === "spell" || art.kind === "story" || (art.kind === "word" && !art.dots && !art.paint);

/** `answer` once it is found: the missing letter drops in, or the story ends. */
export const WideArt: React.FC<{ art: Art; answer?: Art }> = ({ art, answer }) => {
  if (art.kind === "word") return <span className="grid h-20 place-items-center"><LetterWord text={art.text} height={64} /></span>;
  if (art.kind === "sentence") return (
    <span className="flex min-h-16 flex-wrap items-center justify-center gap-x-5 gap-y-2">{art.text.split(" ").map((w, i) => <LetterWord key={i} text={w} height={38} />)}</span>
  );
  if (art.kind === "spell") return (
    <span className="flex items-center justify-center gap-5">
      <SquarePicture name={art.name} size={92} />
      <LetterWord text={answer?.kind === "letter" ? art.text.replace("_", answer.letter) : art.text} height={64} />
    </span>
  );
  if (art.kind !== "story") return null;
  return (
    <span className="flex items-center justify-center gap-2">
      {art.items.map((name) => <SquarePicture key={name} name={name} size={84} />)}
      <span className={`grid h-[84px] w-[84px] place-items-center rounded-2xl border-2 ${answer ? "border-transparent" : "border-dashed border-violet-500"}`}>{answer && <AnyArt art={answer} size="100%" />}</span>
    </span>
  );
};

/** Any picture a question can show, at a given size. */
export const AnyArt: React.FC<{ art: Art; size: number | string }> = ({ art, size }) => {
  if (art.kind === "picture") return <SquarePicture name={art.name} size={size} />;
  if (art.kind === "letter") return <span className="grid place-items-center" style={{ width: size, height: size }}><LetterWord text={art.letter} height={art.large ? 104 : 66} /></span>;
  if (art.kind === "word") return (
    <span className="flex flex-col items-center justify-center gap-2" style={{ width: size, height: size }}>
      <LetterWord text={art.text} height={art.text.length > 4 ? 28 : 38} paint={art.paint} />
      {art.dots && <span className="flex gap-0.5">{Array.from({ length: art.dots }, (_, i) => <Picture key={i} name="counter" className="w-4" />)}</span>}
    </span>
  );
  if (art.kind === "some") return art.count === 1 ? <SquarePicture name={art.name} size="62%" /> : (
    <span className="flex flex-wrap items-center justify-center" style={{ width: size, height: size }}>{Array.from({ length: art.count }, (_, i) => <Picture key={i} name={art.name} className="w-1/2 object-contain" />)}</span>
  );
  return <WideArt art={art} />;
};

/** The box a sorted piece goes into. */
export const BinArt: React.FC<{ look: Look }> = ({ look }) => (
  <span className="absolute inset-0 rounded-3xl border-4 border-line bg-surface">
    <span className="absolute inset-x-1 top-[6%] flex h-[52%] items-center justify-center">
      {look.kind === "claps" ? Array.from({ length: look.n }, (_, i) => <Picture key={i} name="clap" className="h-[72%] w-[44%] object-contain" />)
        : look.kind === "pair" ? look.names.map((name) => <Picture key={name} name={name} className="h-full w-1/2 object-contain" />)
          : <Picture name={look.name} className="h-full object-contain" />}
    </span>
  </span>
);
