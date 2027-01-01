import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  BookOpen,
  PencilLine,
  Pin,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Press } from '../../early';
import { Picture } from '../../early/Picture';
import {
  draftKey,
  loadWriting,
  saveWriting,
  type WritingDraft,
} from '../../../../lib/learning/writingDrafts';
import type { ReadingCard } from '../question';
import type { ReplyProps } from './types';
import './reading.css';

type Props = ReplyProps<'reading'>;
function Instructions({ card }: { card: ReadingCard }) {
  return card.mode === 'order' ? (
    <>Build in order</>
  ) : card.answer.length > 1 ? (
    <>Pick {card.answer.length}</>
  ) : card.mode === 'pin' ? (
    <>Pin one line</>
  ) : card.mode === 'type' ? (
    <>Write your answer</>
  ) : (
    <>Choose one</>
  );
}
function Diagram({ names }: { names: string[] }) {
  return (
    <span className="flex justify-center items-center gap-3">
      {names.map((name, i) => (
        <span key={name} className="flex items-center gap-3">
          {i > 0 && '→'}
          <Picture name={name} className="size-16 object-contain" />
        </span>
      ))}
    </span>
  );
}
export function ReadingPaper({ card }: { card: ReadingCard }) {
  return (
    <span lang="en" className="grid gap-2 whitespace-pre-line leading-relaxed">
      {card.diagram && <Diagram names={card.diagram} />}
      {card.lead && <b>{card.lead}</b>}
      <span>{card.page}</span>
      {card.mode === 'type' ? (
        <span>____________________________________</span>
      ) : card.mode === 'pin' ? (
        <span>
          {card.options.includes('Not enough evidence')
            ? '□ Not enough evidence'
            : ''}
        </span>
      ) : (
        <span>{card.options.join('   /   ')}</span>
      )}
      {card.write && (
        <>
          <b>{card.write}</b>
          <span>Choose two cards: {card.plan?.join(' · ')}</span>
          <span>Write 1–3 sentences. Reread and revise.</span>
          {[1, 2, 3].map((i) => (
            <span key={i}>____________________________________</span>
          ))}
          {card.checks?.map((c) => (
            <span key={c}>□ {c}</span>
          ))}
        </>
      )}
    </span>
  );
}

const blank = (): WritingDraft => ({
  plan: [],
  first: '',
  revision: null,
  checks: [],
});
function Composer({ reply: q, draftOwner, live, solved, move, made }: Props) {
  const key = draftOwner ? draftKey(draftOwner, q.ref) : undefined;
  const [draft, setDraft] = useState(
    () => (key && loadWriting(key)) || blank(),
  );
  const [notice, notify] = useState('');
  const [original, showOriginal] = useState(false);
  const locked = !live || solved;
  const ready = draft.plan.length === 2;
  const text = draft.revision ?? draft.first;
  const count = text
    .trim()
    .split(/[.!?]+/)
    .filter((s) => /[a-z0-9]/i.test(s)).length;
  const confirm = (yes: boolean) =>
    move((now) => ({ ...now, held: yes ? 1 : -1 }));
  function change(patch: Partial<WritingDraft>) {
    if (made.held === 1) confirm(false);
    setDraft({ ...draft, ...patch });
    notify('');
  }
  return (
    <section className="reader-compose">
      <strong className="flex gap-2 items-center">
        <PencilLine size={19} />
        Writing desk
      </strong>
      <p>{q.write}</p>
      <p className="text-sm">
        Plan first. Pick two cards in the order you want.
      </p>
      <div className="reader-tools">
        {q.plan?.map((v, i) => {
          const at = draft.plan.indexOf(v);
          return (
            <Press
              key={v}
              name={'plan-' + i}
              className="reader-card"
              disabled={locked}
              pressed={at >= 0}
              onClick={() =>
                change({
                  plan:
                    at >= 0
                      ? draft.plan.filter((x) => x !== v)
                      : [...draft.plan, v].slice(-2),
                })
              }
            >
              {at >= 0 ? at + 1 + ' · ' : ''}
              {v}
            </Press>
          );
        })}
      </div>
      {ready && (
        <>
          <b>{draft.plan.join(' → ')}</b>
          {draft.revision !== null && (
            <details>
              <summary>Compare versions</summary>
              <p className="whitespace-pre-wrap">
                {original ? draft.revision : draft.first}
              </p>
              <button
                type="button"
                disabled={locked}
                onClick={() => showOriginal(!original)}
              >
                <RotateCcw size={16} />
                Edit {original ? 'revision' : 'original'}
              </button>
            </details>
          )}
          <label>
            {draft.revision === null || original ? 'First draft' : 'Revision'} ·
            Write 1–3 sentences
            <textarea
              rows={3}
              maxLength={600}
              disabled={locked}
              value={original ? draft.first : text}
              onChange={(e) =>
                change(
                  original || draft.revision === null
                    ? { first: e.target.value }
                    : { revision: e.target.value },
                )
              }
            />
          </label>
          {draft.revision === null && (
            <button
              type="button"
              disabled={locked || !text.trim()}
              onClick={() => change({ revision: draft.first })}
            >
              Revise a copy
            </button>
          )}
          {count > 3 && <p>Choose your three most important sentences.</p>}
          <fieldset disabled={locked}>
            <legend>Check your work with a reader or on your own</legend>
            {q.checks?.map((c, i) => (
              <label key={c}>
                <input
                  type="checkbox"
                  checked={draft.checks[i] ?? false}
                  onChange={() => {
                    const checks = [...draft.checks];
                    checks[i] = !checks[i];
                    setDraft({ ...draft, checks });
                    notify('');
                  }}
                />
                {c}
              </label>
            ))}
          </fieldset>
          <small>
            Only the question above is scored. Your writing and check marks are
            yours.
          </small>
          <button
            type="button"
            data-early="share"
            aria-pressed={made.held === 1}
            disabled={locked || count < 1 || count > 3 || original}
            onClick={() => {
              confirm(made.held !== 1);
              if (key && made.held !== 1)
                notify(
                  saveWriting(key, draft)
                    ? 'Saved on this device.'
                    : 'Could not save on this device.',
                );
            }}
          >
            {made.held === 1 ? (
              <>
                <Check size={18} />
                Reviewed
              </>
            ) : (
              'I reviewed my writing'
            )}
          </button>
        </>
      )}
      {key && (
        <div className="reader-tools">
          <button
            disabled={locked}
            type="button"
            onClick={() =>
              notify(
                saveWriting(key, draft)
                  ? 'Saved on this device.'
                  : 'Could not save on this device.',
              )
            }
          >
            Save draft
          </button>
          <button
            disabled={locked}
            type="button"
            onClick={() => {
              if (window.confirm('Discard both versions and your plan?')) {
                showOriginal(false);
                change(blank());
                notify(
                  saveWriting(key, null)
                    ? 'Discarded.'
                    : 'Could not delete the saved copy.',
                );
              }
            }}
          >
            Discard
          </button>
        </div>
      )}
      <small role="status">{notice}</small>
    </section>
  );
}

/** The text. A long one scrolls in its own box, and says so until the end is on screen. */
function Passage({ text, large }: { text: string; large: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const look = () => {
    const el = box.current;
    if (el) setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 12);
  };
  useEffect(() => {
    look();
    if (typeof ResizeObserver === 'undefined' || !box.current) return;
    const watch = new ResizeObserver(look);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [text, large]);
  return (
    <div className="reader-passage">
      <div
        ref={box}
        onScroll={look}
        className={
          'reader-text ' +
          (large ? 'reader-large ' : '') +
          (more ? 'reader-more' : '')
        }
        tabIndex={more ? 0 : undefined}
      >
        {text.split('\n').map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {more && (
        <button
          type="button"
          data-early="more"
          onClick={() =>
            box.current?.scrollBy?.({
              top: box.current.clientHeight * 0.75,
              behavior: 'smooth',
            })
          }
        >
          <ArrowDown size={18} />
          More to read
        </button>
      )}
    </div>
  );
}

export function Reading(props: Props) {
  const { reply: q, made, move, live, solved, demo } = props;
  const locked = !live || solved;
  const [focus, setFocus] = useState(false);
  const [method, setMethod] = useState(false);
  const pin = q.mode === 'pin',
    order = q.mode === 'order';
  const select = (i: number) =>
    move((now) => {
      const list = now.list.includes(i)
        ? now.list.filter((v) => v !== i)
        : [...now.list, i].slice(-q.answer.length);
      return { ...now, list };
    });
  const idea = pin
    ? 'Read each line. Which one helps prove the point?'
    : order
      ? 'Find the first part. Read forward and try the next part.'
      : q.mode === 'type'
        ? 'Read the whole line. Check each letter and mark.'
        : 'Try each choice in the text. Does it fit every clue?';
  return (
    <div lang="en" className="reader-board">
      <div className="reader-page">
        <div className="reader-tools">
          <button
            type="button"
            data-early="reread"
            disabled={locked}
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          >
            <BookOpen size={18} />
            {focus ? 'Normal print' : 'Read closer'}
          </button>
          <button
            type="button"
            data-early="strategy"
            disabled={locked}
            aria-pressed={method}
            onClick={() => setMethod(!method)}
          >
            {method ? 'Hide steps' : 'Steps'}
          </button>
        </div>
        {method && <p className="reader-idea">{idea}</p>}
        {q.lead && <p className="font-bold">{q.lead}</p>}
        {q.diagram && <Diagram names={q.diagram} />}
        {!pin && <Passage text={q.page} large={focus} />}
        {pin && <small>Read all the lines. Tap to pin or unpin.</small>}
        {solved && q.image && (
          <Picture name={q.image} className="mx-auto size-28 object-contain" />
        )}
      </div>
      <div className="reader-caption">
        <Instructions card={q} />
        {q.answer.length > 1 && (
          <span>
            {made.list.length} / {q.answer.length}
          </span>
        )}
      </div>
      {order && (
        <div className="reader-tray" aria-live="polite">
          {made.list
            .map((i) => q.options[i])
            .join(q.joinParts ? '' : ' ')
            .replace(/ ([?!.])/g, '$1') || '…'}
        </div>
      )}
      {q.mode === 'type' ? (
        <input
          className="reader-entry"
          type="text"
          data-early="entry"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={170}
          aria-label="Your answer"
          disabled={locked}
          value={made.boxes[0] ?? ''}
          onChange={(e) => {
            const value = e.target.value;
            move((now) => ({ ...now, boxes: [value] }));
          }}
        />
      ) : (
        <div
          className={
            'reader-options ' +
            (pin ? 'reader-lines ' : '') +
            (focus && pin ? 'reader-large' : '')
          }
        >
          {q.options.map((v, i) => {
            const at = made.list.indexOf(i);
            return (
              <Press
                key={v}
                className="reader-card"
                name={'choice-' + i}
                disabled={locked}
                pressed={at >= 0}
                onClick={() => select(i)}
              >
                {pin && (
                  <Pin size={17} fill={at >= 0 ? 'currentColor' : 'none'} />
                )}
                {at >= 0 && order && <strong>{at + 1}</strong>}
                {v}
              </Press>
            );
          })}
        </div>
      )}
      {q.write && !demo && <Composer {...props} />}
    </div>
  );
}
