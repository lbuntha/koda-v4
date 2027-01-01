// Vite-only preview. No learning context, rewards or changes to family preferences.
import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import { skill } from '../../src/skills/category-sort';
import { withLessonEdits } from '../../src/lib/lessonContent';
import { createKodaSDK } from '../../src/skills/sdk/createKodaSDK';
import { skillLocales } from '../../src/skills/kit/i18n';
const { t } = skillLocales('category-sort');
const root = createRoot(document.getElementById('root')!);
const lessons = skill.lessons.map((l) => withLessonEdits(skill.manifest.id, l));
const stage = new URLSearchParams(location.search).get('stage');
const index = lessons.findIndex((l) => l.id === stage);
const open = (i: number) => {
  location.search = '?stage=' + lessons[i].id;
};
if (index < 0) {
  root.render(
    <main className="mx-auto grid max-w-lg gap-4 p-6">
      <img className="mx-auto w-32" src="/skills/category-sort/folders.svg" alt="" />
      <h1 className="text-3xl font-black">{t('title')}</h1>
      {lessons.map((lesson, i) => (
        <button
          key={lesson.id}
          className="rounded-2xl bg-violet-700 p-3 text-lg font-bold text-white"
          onClick={() => open(i)}
        >
          {i + 1} · {lesson.title}
        </button>
      ))}
    </main>,
  );
} else {
  const lesson = lessons[index];
  const koda = createKodaSDK(
    skill.manifest.id,
    {
      theme: 'light',
      exit() {
        location.href = location.pathname;
      },
      completeSkill() {},
      getSnapshot: () => ({ streakDays: 0, problemsSolved: 0, dailyGoal: 3, dailySolved: 0 }),
      nextLesson:
        index + 1 < lessons.length ? { lessonNumber: index + 2, open: () => open(index + 1) } : null,
    },
    { features: skill.features, settings: skill.settings },
  );
  const Board = skill.activities.board.component;
  root.render(
    <Board
      koda={koda}
      params={{ ...lesson.params, seed: 'preview' }}
      level={index + 1}
      lesson={{ ...lesson, levelNumber: index + 1 }}
      onComplete={() => {}}
    />,
  );
}
