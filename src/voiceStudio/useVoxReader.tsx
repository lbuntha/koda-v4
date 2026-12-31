import { useEffect, useState } from 'react';
import { MyAiKeysCard } from '../components/account/MyAiKeysCard';
import { UISelect } from '../components/ui';
import { useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import { fetchVoxVoices, orderedFor, VoxKeyRequired, type VoxVoice } from '../library/voxApi';
import { VOXCPM_URL } from '../library/voxProvider';

export function useVoxReader(lang: string) {
  const { t } = useT();
  const [enabled, setEnabled] = useState(false);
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
  const selected = list.find((v) => v.id === choices[lang]);
  const provider = enabled ? 'VoxCPM' : 'Gemini';
  const controls = (
    <>
      <div role="group" aria-label={t('studio.voice.sourceGroup')} className="flex gap-2">
        {['Gemini', 'VoxCPM'].map((name) => (
          <button key={name} type="button" aria-pressed={provider === name}
            className={themeSystem.button(provider === name ? 'primary' : 'secondary', 'sm')}
            onClick={() => setEnabled(name === 'VoxCPM')}>{name}</button>
        ))}
      </div>
      {enabled && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <a href={VOXCPM_URL} target="_blank" rel="noopener noreferrer" className="text-sm underline">
              Koda Voice · {new URL(VOXCPM_URL).host}
            </a>
            <button type="button" className={themeSystem.button('secondary', 'sm')}
              disabled={!voices && !error} onClick={refresh}>{t('studio.voice.refreshVox')}</button>
          </div>
          {error instanceof VoxKeyRequired ? <MyAiKeysCard onVoxConnected={refresh} />
            : error ? <p role="alert">{error.message}</p>
            : !voices ? <p role="status">{t('studio.voice.loading')}</p>
            : !list.length ? <p>{t('studio.voice.voxEmpty')}</p>
            : <label className="block">
                <span className="koda-admin-label">{t('voiceStudio.actor')}</span>
                <UISelect value={selected?.id ?? ''} onChange={(e) => setChoices({ ...choices, [lang]: e.target.value })}>
                  <option value="" disabled>{t('studio.voice.chooseVoxFirst')}</option>
                  {list.map((v) => <option key={v.id} value={v.id}>
                    {v.name} · {t(v.group === 'saved' ? 'studio.voice.savedVox' : 'studio.voice.readyVox')}
                  </option>)}
                </UISelect>
              </label>}
          <p className="text-xs text-muted">{t('voiceStudio.voxBatch')}</p>
        </div>
      )}
    </>
  );
  return { enabled, provider, controls, selected };
}
