import { currentLanguage } from "../../../lib/i18n";
import { localizeLesson } from "../../../lib/lessonText";
import { playCopy } from "../../kit";
import lessonsJson from "../lessons.json";
import { STAGES } from "./tricks";

type Lesson = Parameters<typeof localizeLesson>[1];

/** The words of a stage, taken from the lesson that teaches it so they are written once. */
export function stageCopy(stage: number) {
  const lesson = (lessonsJson.lessons as unknown as Lesson[]).find((l) => l.id === STAGES[stage])!;
  const local = localizeLesson("cube-play", lesson, currentLanguage());
  const copy = playCopy(local.params);
  return { title: local.title, look: copy.audioPrompt, tip: copy.kidTip };
}
