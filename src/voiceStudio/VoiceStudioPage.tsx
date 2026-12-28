import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';

import { useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import { COMMON_VOICE } from '../lib/voiceClips';
import { SKILLS } from '../skills/registry';
import { UITabs } from '../components/ui';
import { VoiceOverview } from './VoiceOverview';
import { VoiceSettings } from './VoiceSettings';
import { VoiceWorkbench } from './VoiceWorkbench';

/**
 * Voice Studio: where every skill's voice stands, and the shared voice.
 *
 * Each skill's own lines are voiced from its Voice tab in Skills Studio; the
 * same screen opens here from the overview, so a whole language can be worked
 * through from one place. The shared voice — praise and number words every
 * skill uses — belongs to no skill, so it lives here.
 */

type View = 'skills' | 'common' | 'art';

export function VoiceStudioPage() {
  const { t } = useT();
  const [view, setView] = useState<View>('skills');
  const [open, setOpen] = useState<string | null>(null);

  if (open) {
    const name =
      open === COMMON_VOICE
        ? t('voiceStudio.common')
        : (SKILLS.find((s) => s.manifest.id === open)?.manifest.name ?? open);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen(null)}
            className={themeSystem.button('ghost', 'sm')}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />{' '}
            {t('voiceStudio.overview.allSkills')}
          </button>
          <h2 className="text-lg font-bold text-ink">{name}</h2>
        </div>
        <VoiceWorkbench skillId={open} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('voiceStudio.intro')}</p>
      <UITabs
        items={[
          {
            id: 'skills',
            label: t('voiceStudio.overview.tab'),
            count: SKILLS.length,
          },
          { id: 'art', label: t('artFlow.title') },
          { id: 'common', label: t('voiceStudio.common') },
        ]}
        value={view}
        onChange={setView}
        label={t('nav.voice-studio')}
      />
      {view === 'skills' ? (
        <>
          <section className="rounded-2xl border-2 border-line bg-surface p-3 sm:p-4">
            <VoiceSettings compact />
          </section>
          <VoiceOverview onOpen={setOpen} />
        </>
      ) : (
        <VoiceWorkbench key={view} skillId={COMMON_VOICE} art={view === 'art'} />
      )}
    </div>
  );
}
