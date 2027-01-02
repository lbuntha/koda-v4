import { useState } from 'react';
import { Settings2 } from 'lucide-react';

import { useT } from '../lib/i18n';
import { UIButton, UIModal, UISelect } from '../components/ui';
import {
  actorFor,
  useVoicePrefs,
  voiceLanguageFor,
  voiceLanguages,
} from './prefs';
import type { useVoxReader } from './useVoxReader';
import { VoiceSettings } from './VoiceSettings';

/** "Gemini · Lila": who reads when a line is made with AI. */
export function useReaderName(
  vox: ReturnType<typeof useVoxReader>,
  lang: string,
): string {
  const [prefs] = useVoicePrefs();
  const actor = actorFor(prefs, lang);
  const who = vox.enabled
    ? vox.selected?.name
    : actor[0].toUpperCase() + actor.slice(1);
  return who ? `${vox.provider} · ${who}` : vox.provider;
}

/**
 * The language worked in, and the AI voice: chosen once, for every skill and for
 * the common sounds, so the app sounds like one person. It sits at the top of
 * every Voice Studio screen.
 */
export function VoiceBar({
  vox,
  skillId,
  locked = false,
}: {
  vox: ReturnType<typeof useVoxReader>;
  skillId?: string;
  locked?: boolean;
}) {
  const { t } = useT();
  const [prefs, setPrefs] = useVoicePrefs();
  const [open, setOpen] = useState(false);
  const lang = voiceLanguageFor(prefs.lang, skillId);
  const name = useReaderName(vox, lang);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-44">
        <UISelect
          aria-label={t('voiceStudio.language')}
          value={lang}
          disabled={locked}
          onChange={(e) => setPrefs({ lang: e.target.value })}
        >
          {voiceLanguages(skillId).map((l) => (
            <option key={l.code} value={l.code} lang={l.code}>
              {l.name === l.englishName
                ? l.name
                : `${l.name} · ${l.englishName}`}
            </option>
          ))}
        </UISelect>
      </div>
      <UIButton
        variant="secondary"
        size="sm"
        icon={<Settings2 />}
        disabled={locked}
        onClick={() => setOpen(true)}
      >
        {t('voiceStudio.settings', { name })}
      </UIButton>
      <UIModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={t('voiceStudio.settingsTitle')}
        footer={
          <UIButton onClick={() => setOpen(false)}>
            {t('voiceStudio.settingsDone')}
          </UIButton>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">{t('voiceStudio.settingsNote')}</p>
          {vox.sources}
          <VoiceSettings
            lang={lang}
            reader={vox.enabled ? vox.fields : undefined}
          />
          {vox.notes}
        </div>
      </UIModal>
    </div>
  );
}
