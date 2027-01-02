import { useMemo, useState } from 'react';

import { useT } from '../lib/i18n';
import { saveWordings } from '../lib/i18n/edit';
import type { ApiError } from '../lib/sync';
import { usePermissions } from '../lib/sync';
import { themeSystem } from '../lib/themeSystem';
import {
  UIButton,
  UIPagination,
  UISearchInput,
  UIUndoToast,
} from '../components/ui';
import { skillName, wordsChanged, type TwoWording } from './shared';
import { normText, WordingIndex, wordingKeys } from './wording';

const PAGE = 8;
const KEPT = 'koda_voice_kept_wordings_v1';

/** Looked at and meant to differ. Another wording joining later asks again. */
const signature = (w: TwoWording) =>
  [w.base, ...w.variants.map((v) => v.text).sort()].join('|');
const readKept = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEPT) ?? '[]') as string[];
  } catch {
    return [];
  }
};

export const useKeptWordings = () => {
  const [kept, setKept] = useState(readKept);
  const save = (next: string[]) => {
    setKept(next);
    try {
      localStorage.setItem(KEPT, JSON.stringify(next));
    } catch {
      /* kept for this visit */
    }
  };
  return {
    isKept: (w: TwoWording) => kept.includes(signature(w)),
    keep: (w: TwoWording) => save([...kept, signature(w)]),
    unkeep: (w: TwoWording) => save(kept.filter((k) => k !== signature(w))),
  };
};

/**
 * The same English, said two or more ways. Some are mistakes or old wording;
 * some are right (a triangle is a shape and an instrument). A person who reads
 * the language decides, once, for every skill.
 */
export function TwoWordings({
  items,
  lang,
  dir,
  kept,
}: {
  items: TwoWording[];
  lang: string;
  dir: 'ltr' | 'rtl';
  kept: ReturnType<typeof useKeptWordings>;
}) {
  const { t } = useT();
  const canWord = usePermissions().can('wording:write');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{
    message: string;
    undo: () => Promise<void> | void;
  } | null>(null);
  const needle = query.trim().toLowerCase();
  const open = useMemo(
    () =>
      items.filter(
        (w) =>
          !kept.isKept(w) &&
          `${w.base} ${w.variants.map((v) => v.text).join(' ')}`
            .toLowerCase()
            .includes(needle),
      ),
    [items, kept, needle],
  );
  const pages = Math.max(1, Math.ceil(open.length / PAGE));
  const at = Math.min(page, pages);

  const useEverywhere = async (w: TwoWording, chosen: string) => {
    setBusy(w.base);
    setError('');
    const undos: (() => Promise<void>)[] = [];
    const undo = async () => {
      for (const back of undos.reverse()) await back();
      wordsChanged();
    };
    try {
      const index = new WordingIndex('', lang);
      for (const v of w.variants) {
        if (v.text === chosen) continue;
        const wording = index.find(v.text, w.base);
        if (!wording) throw new Error(t('voiceStudio.notHere'));
        undos.push(
          await saveWordings(
            lang,
            wordingKeys(wording, v.skills, lang),
            normText(chosen),
          ),
        );
      }
      wordsChanged();
      setToast({ message: t('voiceStudio.sameNow'), undo });
    } catch (err) {
      await undo().catch(() => undefined);
      const problem = err as ApiError;
      setError(
        problem?.isOffline
          ? t('admin.translations.offline')
          : (problem?.message ?? String(err)),
      );
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-body">
        {t(canWord ? 'voiceStudio.twoNote' : 'voiceStudio.askAdmin')}
      </p>
      <UISearchInput
        label={t('voiceStudio.search')}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(1);
        }}
      />
      {error && (
        <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
          {error}
        </p>
      )}
      {open.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">
          {t(needle ? 'voiceStudio.nothing' : 'voiceStudio.allChecked')}
        </p>
      ) : (
        <ul
          className={themeSystem.card(
            'default',
            'divide-y divide-line overflow-hidden',
          )}
        >
          {open.slice((at - 1) * PAGE, at * PAGE).map((w) => (
            <li key={w.base} className="space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 lang="en" className="text-base font-extrabold text-ink">
                  {w.base}
                </h3>
                {canWord && (
                  <UIButton
                    size="sm"
                    variant="ghost"
                    disabled={Boolean(busy)}
                    onClick={() => {
                      kept.keep(w);
                      setToast({
                        message: t('voiceStudio.keptAll'),
                        undo: () => kept.unkeep(w),
                      });
                    }}
                  >
                    {t('voiceStudio.keepAll')}
                  </UIButton>
                )}
              </div>
              {w.variants.map((v) => (
                <div
                  key={v.text}
                  className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-line px-3 py-2"
                >
                  <span className="min-w-48 flex-1">
                    <span
                      lang={lang}
                      dir={dir}
                      className="block text-base font-bold leading-relaxed text-ink"
                    >
                      {v.text}
                    </span>
                    <span className="text-xs text-muted">
                      {v.skills.map(skillName).join(', ')}
                    </span>
                  </span>
                  {canWord && (
                    <UIButton
                      size="sm"
                      variant="secondary"
                      disabled={Boolean(busy)}
                      onClick={() => void useEverywhere(w, v.text)}
                    >
                      {t('voiceStudio.useEverywhere')}
                    </UIButton>
                  )}
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
      <UIPagination page={at} pages={pages} onPage={setPage} />
      {toast && (
        <UIUndoToast
          message={toast.message}
          actionLabel={t('voiceStudio.undo')}
          onAction={() => {
            const { undo } = toast;
            setToast(null);
            void Promise.resolve(undo()).catch(() =>
              setError(t('voiceStudio.undoFailed')),
            );
          }}
          onDone={() => setToast(null)}
        />
      )}
    </div>
  );
}
