import { createBoard, createSheet, type BoardSkill } from '../../kit/board';
import '../../kit/i18n';
import { LanguageScope, translate } from '../../../lib/i18n';
import { ask, FIRST } from '../internal/ask';

export const tx: BoardSkill['t'] = (key, vars) => translate('skills.grade3-english.' + key, vars, 'en');
const spec: BoardSkill = {
  title: 'English Builders',
  first: FIRST,
  language: 'en',
  t: tx,
  lessonOf: (id) => id,
  ask,
  together: true,
};
const EnglishBoard = createBoard(spec);
export const Board: typeof EnglishBoard = (props) => (
  <LanguageScope value="en">
    <EnglishBoard {...props} />
  </LanguageScope>
);
export const boardSheet = createSheet(spec);
