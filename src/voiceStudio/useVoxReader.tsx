import { useEffect, useState } from 'react';
import { MyAiKeysCard } from '../components/account/MyAiKeysCard';
import { RefreshCw } from 'lucide-react';
import { UIButton, UISelect } from '../components/ui';
import { useT } from '../lib/i18n';

import { fetchVoxVoices, orderedFor, VoxKeyRequired, type VoxVoice } from '../library/voxApi';
import { VOXCPM_URL } from '../library/voxProvider';

export const SOURCE_NAME = { gemini: 'Gemini', vox: 'VoxCPM', openai: 'ChatGPT' } as const;
export type VoiceSource = keyof typeof SOURCE_NAME;

interface BookOptions {
  source: VoiceSource;
  onSource: (source: VoiceSource) => void;
  voiceId: string;
  onVoice: (id: string) => void;
  disabled: boolean;
}

export function useVoxReader(lang: string, book?: BookOptions) {
  const { t } = useT();
  const [skillSource, setSkillSource] = useState<VoiceSource>('gemini');
  const source = book?.source ?? skillSource;
  const enabled = source === 'vox';
  const [voices, setVoices] = useState<VoxVoice[]>();
  const [error, setError] = useState<Error>();
  const [version, setVersion] = useState(0);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const refresh = () => setVersion((n) => n + 1);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setVoices(undefined);
    setError(undefined);
    fetchVoxVoices().then(
      (items) => { if (live) setVoices(items); },
      (err) => { if (live) setError(err instanceof Error ? err : new Error(String(err))); },
    );
    return () => { live = false; };
  }, [enabled, version]);

  const list = lang === 'en' || lang === 'km' ? orderedFor(voices ?? [], lang) : voices ?? [];
  const ready = list.filter((v) => v.group !== 'saved');
  const saved = list.filter((v) => v.group === 'saved');
  const id = book ? book.voiceId : choices[lang];
  const selected = book && !id ? ready[0] ?? saved[0] : list.find((v) => v.id === id);
  const provider = SOURCE_NAME[source];
  const sources: VoiceSource[] = book ? ['gemini', 'vox', 'openai'] : ['gemini', 'vox'];
  const controls = (
    <>
      <div role="group" aria-label={t('studio.voice.sourceGroup')} className="flex flex-wrap gap-2">
        {sources.map((key) => (
          <UIButton key={key} type="button" size="sm" aria-pressed={source === key}
            variant={source === key ? 'primary' : 'outline'} disabled={book?.disabled}
            onClick={() => (book ? book.onSource(key) : setSkillSource(key))}>
            {t('studio.voice.sourceVoices', { name: SOURCE_NAME[key] })}
          </UIButton>
        ))}
      </div>
      {enabled && (
        <fieldset disabled={book?.disabled} className="min-w-0 space-y-3 rounded-2xl border border-line bg-surface p-3">
          <legend className="koda-admin-card-title px-1">{t('studio.voice.chooseNamed', { name: provider })}</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a href={VOXCPM_URL} target="_blank" rel="noopener noreferrer" className="text-xs text-muted underline">
              Koda Voice · {new URL(VOXCPM_URL).host}
            </a>
            <UIButton type="button" variant="ghost" size="sm" icon={<RefreshCw className="h-4 w-4" />}
              disabled={!voices && !error} onClick={refresh}>{t('studio.voice.refreshVox')}</UIButton>
          </div>
          {error instanceof VoxKeyRequired ? <MyAiKeysCard onVoxConnected={refresh} />
            : error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error.message}</p>
            : !voices ? <p role="status">{t('studio.voice.loading')}</p>
            : !list.length ? <p>{t('studio.voice.voxEmpty')}</p>
            : <>
                <label className="grid gap-1.5">
                  <span className="koda-admin-label">{t('voiceStudio.actor')}</span>
                  <UISelect value={selected?.id ?? ''} onChange={(e) => {
                    const value = e.target.value;
                    if (book) book.onVoice(value);
                    else setChoices({ ...choices, [lang]: value });
                  }}>
                    <option value="" disabled>{t('studio.voice.chooseVoxFirst')}</option>
                    {[ready, saved].map((group, i) => group.length > 0 && (
                      <optgroup key={i} label={t(i ? 'studio.voice.savedVox' : 'studio.voice.readyVox') + ' (' + group.length + ')'}>
                        {group.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                      </optgroup>
                    ))}
                  </UISelect>
                </label>
                {selected?.description && <p className="text-xs text-muted">{selected.description}</p>}
                <p className="text-sm text-muted">{t(book ? 'studio.voice.listenFirst' : 'voiceStudio.voxBatch')}</p>
              </>}
        </fieldset>
      )}
    </>
  );
  return { enabled, provider, controls, selected, error };
}
