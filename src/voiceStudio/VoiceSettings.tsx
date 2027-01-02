import { useT } from '../lib/i18n';
import { gradesName, PRE_K } from '../lib/grades';
import { UISelect, UIToggle } from '../components/ui';
import { GEMINI_VOICES, type GeminiVoice } from './api';
import {
  actorFor,
  GRADE_CAPS,
  useVoicePrefs,
} from './prefs';

export const gradeCapLabel = (
  t: ReturnType<typeof useT>['t'],
  grade: number,
) =>
  grade >= 12
    ? t('voiceStudio.gradeAll')
    : gradesName(t, PRE_K, grade);

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-bold text-muted">{label}</span>
      {children}
    </label>
  );
}

/** Who reads, for which grades, and whether a new recording waits to be heard. */
export function VoiceSettings({
  lang,
  reader,
}: {
  lang: string;
  /** Who reads, when it is not Gemini: goes where Gemini's actor does. */
  reader?: React.ReactNode;
}) {
  const { t } = useT();
  const [prefs, setPrefs] = useVoicePrefs();

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {reader ?? (
          <Field label={t('voiceStudio.actor')}>
            <UISelect
              value={actorFor(prefs, lang)}
              onChange={(e) =>
                setPrefs({
                  actors: {
                    ...prefs.actors,
                    [lang]: e.target.value as GeminiVoice,
                  },
                })
              }
            >
              {GEMINI_VOICES.map((v) => (
                <option key={v} value={v}>
                  {v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </UISelect>
          </Field>
        )}
        <Field label={t('voiceStudio.gradeCap')}>
          <UISelect
            value={String(prefs.upToGrade)}
            onChange={(e) => setPrefs({ upToGrade: Number(e.target.value) })}
          >
            {GRADE_CAPS.map((g) => (
              <option key={g} value={g}>
                {gradeCapLabel(t, g)}
              </option>
            ))}
          </UISelect>
        </Field>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3 py-2">
        <span className="text-sm text-ink">{t('voiceStudio.autoApprove')}</span>
        <UIToggle
          checked={prefs.autoApprove}
          onChange={() => setPrefs({ autoApprove: !prefs.autoApprove })}
          label={t('voiceStudio.autoApprove')}
          tone="emerald"
        />
      </div>
    </div>
  );
}
