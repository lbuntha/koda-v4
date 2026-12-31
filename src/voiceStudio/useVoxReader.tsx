import { useEffect, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

import { MyAiKeysCard } from '../components/account/MyAiKeysCard';
import { UIButton, UISelect } from '../components/ui';
import { useT } from '../lib/i18n';
import { fetchVoxReaders, orderedFor, VoxKeyRequired, type VoxReaders } from '../library/voxApi';
import { useVoicePrefs } from './prefs';
import { Field } from './VoiceSettings';

export const SOURCE_NAME = { gemini: 'Gemini', vox: 'Koda Voice', openai: 'ChatGPT' } as const;
export type VoiceSource = keyof typeof SOURCE_NAME;

interface BookOptions {
  source: VoiceSource;
  onSource: (source: VoiceSource) => void;
  voiceId: string;
  onVoice: (id: string) => void;
  disabled: boolean;
}

/**
 * Who reads a line, for every studio: the buttons that choose the source, and
 * Koda Voice's reader and style. The pieces are handed back apart, so each
 * studio puts them where its other readers' choices already are.
 */
export function useVoxReader(lang: string, book?: BookOptions) {
  const { t, language } = useT();
  const [prefs, setPrefs] = useVoicePrefs();
  const [skillSource, setSkillSource] = useState<VoiceSource>('gemini');
  const source = book?.source ?? skillSource;
  const enabled = source === 'vox';
  const [readers, setReaders] = useState<VoxReaders>();
  const [error, setError] = useState<Error>();
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((n) => n + 1);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setReaders(undefined);
    setError(undefined);
    fetchVoxReaders().then(
      (found) => { if (live) setReaders(found); },
      (err) => { if (live) setError(err instanceof Error ? err : new Error(String(err))); },
    );
    return () => { live = false; };
  }, [enabled, version]);

  const voices = readers?.voices ?? [];
  const styles = readers?.styles ?? [];
  const list = lang === 'en' || lang === 'km' ? orderedFor(voices, lang) : voices;
  const ready = list.filter((v) => v.group !== 'saved');
  const saved = list.filter((v) => v.group === 'saved');
  const id = book ? book.voiceId : prefs.voxVoices[lang];
  // Like Gemini, somebody is always ready to read.
  const selected = list.find((v) => v.id === id) ?? ready[0] ?? saved[0];
  const style = (styles.find((s) => s.id === prefs.voxStyle) ?? styles[0])?.id;
  const provider = SOURCE_NAME[source];

  const sources = (
    <div role="group" aria-label={t('studio.voice.sourceGroup')} className="flex flex-wrap gap-2">
      {(book ? (['gemini', 'vox', 'openai'] as const) : (['gemini', 'vox'] as const)).map((key) => (
        <UIButton key={key} type="button" size="sm" aria-pressed={source === key}
          variant={source === key ? 'primary' : 'outline'} disabled={book?.disabled}
          onClick={() => (book ? book.onSource(key) : setSkillSource(key))}>
          {t('studio.voice.sourceVoices', { name: SOURCE_NAME[key] })}
        </UIButton>
      ))}
    </div>
  );

  const fields: ReactNode = selected ? (
    <>
      <Field label={t('voiceStudio.actor')}>
        <UISelect value={selected.id} onChange={(e) => {
          if (book) book.onVoice(e.target.value);
          else setPrefs({ voxVoices: { ...prefs.voxVoices, [lang]: e.target.value } });
        }}>
          {[ready, saved].map((group, i) => group.length > 0 && (
            <optgroup key={i} label={t(i ? 'studio.voice.savedVox' : 'studio.voice.readyVox')}>
              {group.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </optgroup>
          ))}
        </UISelect>
      </Field>
      {styles.length > 1 && (
        <Field label={t('voiceStudio.style')}>
          <UISelect value={style} onChange={(e) => setPrefs({ voxStyle: e.target.value })}>
            {styles.map((s) => <option key={s.id} value={s.id}>{language === 'km' ? s.nameKm : s.name}</option>)}
          </UISelect>
        </Field>
      )}
    </>
  ) : null;

  const refreshButton = (
    <UIButton type="button" variant="ghost" size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={refresh}>
      {t('studio.voice.refreshVox')}
    </UIButton>
  );
  const notes: ReactNode = !enabled ? null
    : error instanceof VoxKeyRequired ? <MyAiKeysCard onVoxConnected={refresh} />
    : error ? (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="alert" className="min-w-0 flex-1 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error.message}</p>
        {refreshButton}
      </div>
    )
    : !readers ? <p role="status" className="text-sm text-muted">{t('studio.voice.loading')}</p>
    : (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm text-muted">
          {!list.length ? t('studio.voice.voxEmpty') : !book ? t('voiceStudio.voxBatch') : selected?.description || t('studio.voice.listenFirst')}
        </p>
        {refreshButton}
      </div>
    );

  return { enabled, provider, sources, fields, notes, selected, style, error };
}
