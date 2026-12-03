/**
 * The Publish step's practice check: the kinds of question this stop's
 * practice will use, from its draft as children would get it, and what would
 * add more (a picture, a recording, a sentence's question, words to build).
 */

import React, { useId } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { canSpeakAny } from "../../library/voice";
import { SoundNames } from "../../soundNames/store";
import type { StopDraft } from "../content";
import { letterById, PATH_LETTERS, type PathLetter } from "../letters";
import type { Lookalikes } from "../find";
import { stopLetter } from "../path";
import { practiceReport } from "../practice/questions";
import { isCheck } from "./aiFill";
import { draftContent } from "./draftCourse";

export const PracticeCheck: React.FC<{ course: string; stopId: string; draft: StopDraft; language: string; help: string | null; lookalikes: Lookalikes }> = ({ course, stopId, draft, language, help, lookalikes }) => {
  const { t } = useT();
  const id = useId();
  const content = draftContent(stopId, draft);
  const target: PathLetter | null = isCheck(stopId) ? null : stopLetter(stopId, { id: "studio", order: 1, stops: [stopId] }, content, help) ?? letterById(stopId) ?? null;
  const targets = target ? [target] : [];
  const speaks = canSpeakAny(language);
  const report = practiceReport({
    targets,
    content,
    all: course === "km" ? [...PATH_LETTERS, ...targets.filter((l) => !letterById(l.id))] : targets,
    met: new Set(),
    settings: { canHear: (l) => Boolean(SoundNames.clipFor(course, l.letter)) || speaks, showsWord: () => true },
    canHearText: (_text, clip) => Boolean(clip) || speaks,
    lookalikes,
  });
  return (
    <section aria-labelledby={id} className="space-y-2 rounded-2xl border border-line p-3">
      <h3 id={id} className="font-black text-ink">
        {t("khmerPathStudio.practice.title")}
      </h3>
      <p className="text-sm text-muted">{t("khmerPathStudio.practice.help")}</p>
      <ul className="flex flex-wrap gap-2">
        {report.kinds.map((k) => (
          <li key={k} className={themeSystem.badge("success")}>
            <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" aria-hidden />
            {t(`khmerPathStudio.practice.kinds.${k}`)}
          </li>
        ))}
      </ul>
      {report.tips.length ? (
        <>
          <p className="pt-1 text-sm font-bold text-body">{t("khmerPathStudio.practice.more")}</p>
          <ul className="space-y-1 text-sm text-body">
            {report.tips.map((tip) => (
              <li key={tip} className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-indigo-600" aria-hidden />
                {t(`khmerPathStudio.practice.tips.${tip}`)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
};
