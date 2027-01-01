import type { WorksheetSource } from '../../types';
import { skillLocales } from '../../kit/i18n';
import { deal, type Card, type Group } from '../internal/rules';
import { Art } from './Art';
import type { Params } from './Sort';

const { t } = skillLocales('category-sort');
type Task = { target: Group; choices: Card[]; expected: string };
export const sheet: WorksheetSource<Params> = {
  build(params, index, seen): Task {
    const setup = { ...params, ...params.question };
    for (let turn = 0; ; turn++) {
      const board = deal(
        setup.stage ?? 0,
        (index % 3) + 1,
        (setup.seed ?? 'paper') + ':' + turn + ':' + index,
      );
      const target =
        board.folders[Math.floor(index / 3) % board.folders.length];
      const all = board.columns.flat();
      const choices = all.filter(
        (c, i) => all.findIndex((v) => v.group === c.group) === i,
      );
      const expected = choices.find((c) => c.group === target)!.id;
      const key = target + '/' + choices.map((c) => c.id).join('/');
      if (!seen.has(key) || turn === 15) {
        seen.add(key);
        return { target, choices, expected };
      }
    }
  },
  prompt: ({ target }: Task) => t(target),
  printed: ({ target, expected }: Task) => ({
    text: t(target) + ' — ' + t('paper'),
    answer: t(expected),
  }),
  method: () => [t('describe'), t('which')],
  figure: ({ choices }: Task) => (
    <span className="inline-flex gap-2 flex-wrap">
      {choices.map((c) => (
        <span
          key={c.id}
          className="inline-grid h-16 min-w-16 place-items-center rounded-lg border p-1 [&_img]:size-14 [&_svg]:size-14"
        >
          {c.word ? t(c.id) : <Art id={c.id} />}
        </span>
      ))}
    </span>
  ),
};
