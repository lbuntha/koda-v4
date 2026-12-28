import { expect, it } from 'vitest';
import { artVoiceLines } from './artLines';
import { studioLines } from './lines';
import { translate } from '../lib/i18n';
import { PICTURES } from '../trace/art/pictures';

const roof = PICTURES[0].parts[1].say;

it.each(['en','km'])('lists playable art lines in %s before a child opens the project', lang => {
  const source = {manifest: {id: 'common'}, lessons: [], voiceLines: artVoiceLines};
  const text = roof[lang];
  const lines = studioLines(source, lang, [], [{text, base: roof.en, clipId: 'art-recording', status:'approved'}]);
  expect(lines.find(l => l.text === text)?.saved?.clipId).toBe('art-recording');
  const texts = lines.map(l => l.text);
  for (const picture of PICTURES) for (const part of picture.parts) expect(texts).toContain(part.say[lang]);
  expect(texts).toContain(translate('artFlow.sayRound', undefined, lang));
  const blue = translate('paint.color.blue', undefined, lang);
  expect(texts).toContain(translate('paint.colourThis', {color:blue}, lang));
  expect(texts).toContain(translate('artFlow.recipe', {a:blue,b:translate('paint.color.red',undefined,lang),color:translate('paint.color.purple',undefined,lang)},lang));
  for(const phrase of texts) expect(phrase).not.toMatch(/[{}]|^(artFlow|paint)\./);
});
