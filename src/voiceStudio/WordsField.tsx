import { useState } from 'react';

import { BASE_LANGUAGE, useT } from '../lib/i18n';
import { messageTexts, saveWordings, tokensOf } from '../lib/i18n/edit';
import type { ApiError } from '../lib/sync';
import { themeSystem } from '../lib/themeSystem';
import { UIButton, UITextarea } from '../components/ui';
import { wordsOf } from './rows';
import { wordsChanged } from './shared';
import { currentMessage, normText, wordingKeys, type Wording } from './wording';

/**
 * One sentence's words, corrected where they are recorded. A save reaches every
 * family the next time the app opens, and every skill that says the sentence.
 */
export function WordsField({
  wording,
  lang,
  dir,
  skills,
  label,
  suggestion,
  onDirty,
  onSaved,
}: {
  wording: Wording;
  lang: string;
  dir: 'ltr' | 'rtl';
  /** The skills that say it: corrected together. */
  skills: readonly string[];
  label: string;
  /** Another wording taken from the row, put in the box to look at before saving. */
  suggestion?: string;
  onDirty: (dirty: boolean) => void;
  onSaved: (undo: () => Promise<void>) => void;
}) {
  const { t } = useT();
  const saved = wordsOf(lang, wording.key);
  const [draft, setDraft] = useState(suggestion ?? saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const needed = tokensOf(
    messageTexts(currentMessage(BASE_LANGUAGE, wording.key)),
  );
  const dirty = normText(draft) !== normText(saved);
  const tokensOk = tokensOf([draft]) === needed;
  const change = (text: string) => {
    setDraft(text);
    onDirty(normText(text) !== normText(saved));
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const undo = await saveWordings(
        lang,
        wordingKeys(wording, skills, lang),
        normText(draft),
      );
      onDirty(false);
      onSaved(undo);
      wordsChanged();
    } catch (err) {
      const problem = err as ApiError;
      setError(
        problem?.isOffline
          ? t('admin.translations.offline')
          : (problem?.message ?? String(err)),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <UITextarea
        aria-label={label}
        lang={lang}
        dir={dir}
        rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 42)))}
        value={draft}
        disabled={busy}
        onChange={(e) => change(e.target.value)}
        className="text-lg font-bold leading-relaxed"
      />
      {dirty && !tokensOk && (
        <p className={themeSystem.flash('error', 'text-sm')}>
          {t('admin.translations.keepTokens', {
            tokens: needed
              .split(',')
              .filter(Boolean)
              .map((x) => `{${x}}`)
              .join(' '),
          })}
        </p>
      )}
      {dirty && skills.length !== 1 && (
        <p className={themeSystem.flash('info', 'text-sm')}>
          {skills.length
            ? t('voiceStudio.changesInSkills', { count: skills.length })
            : t('voiceStudio.changesEverywhere')}
        </p>
      )}
      {error && (
        <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
          {error}
        </p>
      )}
      {dirty && (
        <div className="flex flex-wrap gap-2">
          <UIButton
            size="sm"
            isLoading={busy}
            disabled={!tokensOk || !draft.trim()}
            onClick={() => void save()}
          >
            {t('voiceStudio.saveWords')}
          </UIButton>
          <UIButton
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => change(saved)}
          >
            {t('common.cancel')}
          </UIButton>
        </div>
      )}
    </div>
  );
}
