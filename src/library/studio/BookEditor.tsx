import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Flag, ImagePlus, Images, Mic, Play, Plus, Rocket } from "lucide-react";
import { BookPreview } from "../LibraryPage";
import { deleteBook, requestAiStory, resolveReport, type BookReport } from "../api";
import { clipsOf } from "../clips";
import { playBookRecording } from "../voice";
import { joinPageToPrevious, layoutBook, pageDesign, pagePicture, pageText, paginate, hasOwnPages, withAutomaticPages, withPageChoice } from "../bookLayout";
import { BANDS, LEVELS, MATCH_MAX_QUESTIONS, TARGET_MAX, bookAges, type Band } from "../data/passage";
import { Picture } from "../Picture";
import { bookTopics } from "../tags";
import { UIAgePicker, UIBadge, UIButton, UICard, UIDialog, UIDisclosure, UIFlashMessage, UIInput, UIModal, UIProgressBar, UISelect, UITabs, UITextarea, UITopicPicker } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { AddQuestion, AddWords, BookQuestions, BookWords, wordsOf } from "./BookParts";
import { Back, SaveState, fontOf, useGrade, useKeys, useNotify } from "./desk";
import { libraryDefault, providerOf, type Source } from "./drafters";
import { PagePicture, PagesStep } from "./PagesStep";
import { PageSheet, withSentence } from "./PageSheet";
import { PageTextBar } from "./PageTextBar";
import { PublishChecklist, stopsBook } from "./questions/QuestionChecks";
import { QuizToggles } from "./questions/QuizToggles";
import { shortOf, useShortText } from "./QuestionsPage";
import { SuggestNotes } from "./questions/SuggestNotes";
import { SplitsEditor } from "./SplitsEditor";
import { DrafterSelect, StoryText } from "./StoryBox";
import { withLines, withStory, withoutLines } from "./story";
import type { Draft } from "./questions/shared";
import type { OpenBook } from "./useOpenBook";
import { useQuestionMaker } from "./useQuestionMaker";
import { linesOf, pageOfQuestion } from "./voiceLines";

type Tab = "page" | "questions" | "words" | "voice" | "book";
const TABS: readonly Tab[] = ["page", "questions", "words", "voice", "book"];

interface Problem { text: string; tab: Tab; question?: string }

/**
 * The room a book page gets on each screen a child may hold, toolbar included.
 * The reader arranges a page by the shape of its own box, so a box this size
 * shows the page as that screen would.
 */
const DEVICES = {
  phone: { width: 390, height: 804 },
  side: { width: 812, height: 370 },
  tablet: { width: 788, height: 1132 },
  computer: { width: 1024, height: 720 },
} as const;
type Device = keyof typeof DEVICES;

/** What stops the book being published, each with the place to put it right. */
function useProblems(book: OpenBook): Problem[] {
  const { t } = useT();
  const { draft, verdict, confirmed } = book;
  return useMemo(() => {
    if (!draft.sentences.length) return [{ text: t("studio.desk.noStory"), tab: "page" as const }];
    const out: Problem[] = [];
    if (draft.language === "km" && !confirmed) out.push({ text: t("studio.desk.splitsWait"), tab: "page" });
    for (const c of verdict.checks) if (stopsBook(c) && !(c.rule === 8 && !confirmed)) out.push({ text: c.message, tab: "questions", question: c.question });
    const need = draft.questionCounts ?? BANDS[draft.band];
    const have = { understand: verdict.counts.comprehension, words: verdict.counts.vocab, spell: verdict.counts.spell, match: verdict.counts.match };
    const short = shortOf(draft);
    for (const part of ["understand", "words", "spell", "match"] as const) {
      const want = need[part];
      if (short[part]) out.push({ text: t("studio.desk.moreOf", { count: short[part]!, part: t(`library.part.${part}`) }), tab: "questions" });
      else if (want !== undefined && have[part] > want) out.push({ text: t("studio.desk.tooMany", { have: have[part], want, part: t(`library.part.${part}`) }), tab: "book" });
    }
    if (!out.length && !verdict.publishable) out.push({ text: t("studio.summary.reviewNeeded"), tab: "book" });
    return out;
  }, [draft, verdict, confirmed, t]);
}

/** One page for the whole book: its pages, the page itself to write on, and everything about it beside it. */
export function BookEditor({ book, reports, categories, backLabel, onBack, onRecord, onGone }: {
  book: OpenBook; reports: readonly BookReport[]; categories: readonly string[]; backLabel: string;
  onBack(): void; onRecord(line?: string): void; onGone(): void;
}) {
  const { t } = useT();
  const notify = useNotify();
  const { draft } = book;
  const pages = paginate(draft);
  const story = useMemo(() => layoutBook(draft).story, [draft]);
  const [wanted, setPage] = useState(0);
  const page = Math.min(wanted, pages.length);
  const [tab, setTab] = useState<Tab>("page");
  const [openQ, setOpenQ] = useState<string | null>(null);
  const [view, setView] = useState<"page" | "child" | "pictures">("page");
  const [device, setDevice] = useState<Device | "edit">("edit");
  const [picking, setPicking] = useState(false);
  const [writing, setWriting] = useState<"line" | "page" | null>(null);
  const [listen, setListen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [refused, setRefused] = useState("");
  const [settled, setSettled] = useState<string[]>([]);
  const [told, setTold] = useState(book.recovery !== "");
  const problems = useProblems(book);
  const km = draft.language === "km";
  const go = (n: number) => { setOpenQ(null); setPage(Math.max(0, Math.min(pages.length, n))); };
  useKeys((e) => { if (e.key === "ArrowRight") go(page + 1); else if (e.key === "ArrowLeft") go(page - 1); }, view === "page");

  /** A change worth an Undo. */
  const change = (next: Draft, message: string, sure?: boolean) => {
    const was = { draft: book.current(), confirmed: book.confirmed };
    book.edit(next);
    if (sure === false) book.setConfirmed(false);
    notify(message, () => book.restore(was.draft, was.confirmed));
  };
  const publish = async () => {
    setPublishing(true);
    setRefused("");
    const bad = await book.publish();
    setPublishing(false);
    if (bad === null) notify(t("studio.desk.nowLive", { count: 1 }));
    else setRefused(bad === "unsaved" ? book.problem || t("studio.error.save") : t("studio.error.publish", { reason: bad }));
  };
  // A Khmer book's voice is checked by ear: no rule can hear a wrong word.
  const askPublish = () => (km && clipsOf(draft).length ? setListen(true) : void publish());
  const fix = (p: Problem) => {
    setTab(p.tab);
    const q = p.question && draft.questions.find((x) => x.id === p.question);
    if (q) { setPage(pageOfQuestion(draft, q, pages) ?? 0); setOpenQ(q.id); }
    else if (p.tab === "page" && page === 0) setPage(Math.min(1, pages.length));
  };

  const open = reports.filter((r) => !settled.includes(r.id));
  const head = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Back label={view === "page" ? backLabel : t("studio.desk.backToBook")} onClick={() => (view === "page" ? onBack() : setView("page"))} />
      <div className="flex flex-wrap items-center gap-2">
        <SaveState book={book} />
        {view === "page" && <UIButton type="button" size="sm" variant="secondary" disabled={!draft.sentences.length} icon={<BookOpen aria-hidden="true" />} onClick={() => setView("child")}>{t("studio.desk.readAsChild")}</UIButton>}
        {book.live && !book.changed ? <UIBadge variant="success">{t("studio.desk.live")}</UIBadge>
          : <UIButton type="button" size="sm" icon={<Rocket aria-hidden="true" />} isLoading={publishing} disabled={publishing || problems.length > 0} onClick={askPublish}>{t(book.live ? "studio.desk.publishEdits" : "studio.desk.publish")}</UIButton>}
      </div>
    </div>
  );

  if (view === "child") {
    const size = device === "edit" ? null : DEVICES[device];
    return (
      <div className="grid gap-4">{head}
        <div className="grid gap-2">
          <UITabs label={t("studio.desk.screen.label")} value={device} onChange={setDevice}
            items={(["edit", "phone", "side", "tablet", "computer"] as const).map((id) => ({ id, label: t(`studio.desk.screen.${id}`) }))} />
          <p className="text-sm text-muted">{t("studio.desk.screen.note")}</p>
        </div>
        <div className="min-w-0 overflow-x-auto">
          {/* A new box is a new reading: the words are measured again from the first page. */}
          <div key={device} className={size ? "mx-auto" : ""} style={size ? { width: size.width, "--reader-height": `${size.height}px` } as CSSProperties : undefined}>
            <BookPreview book={{ ...draft, id: book.id, rev: book.rev || 1 }} onExit={() => setView("page")}
              pageControls={size ? undefined : (p) => <PageTextBar page={p} onText={(ids, patch) => book.edit((d) => withPageChoice(d, ids, patch))} />} />
          </div>
        </div>
      </div>
    );
  }
  if (view === "pictures") return <div className="grid gap-4">{head}<PagesStep draft={draft} onEdit={book.edit} /></div>;

  const bare = story.flatMap((p, i) => (pagePicture(p, draft).key ? [] : [i + 1]));
  const first = problems[0];
  return (
    <div className="grid gap-4">
      {head}
      {told && <UIFlashMessage type="info" message={t(book.recovery === "stale" ? "studio.summary.recoveryStale" : "studio.summary.recovered")} onClose={() => setTold(false)} />}
      {book.problem && <UIFlashMessage type="error" message={book.problem} />}
      {refused && <UIFlashMessage type="error" message={refused} onClose={() => setRefused("")} />}
      {open.length > 0 && (
        <section className="grid gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3 dark:border-rose-800 dark:bg-rose-950/50">
          <h2 className="flex items-center gap-2 font-bold text-rose-900 dark:text-rose-100"><Flag className="h-4 w-4" aria-hidden="true" />{t("studio.reportedBy")}</h2>
          {open.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink">
              <span><b>{t(`library.report.reason.${r.reason}`)}</b>{r.note && ` — “${r.note}”`}</span>
              <UIButton type="button" size="sm" variant="secondary" onClick={async () => { try { await resolveReport(r.id); setSettled((x) => [...x, r.id]); } catch (e) { setRefused(e instanceof Error ? e.message : t("studio.error.generic")); } }}>{t("studio.resolved")}</UIButton>
            </div>
          ))}
        </section>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[6.5rem_minmax(0,1fr)_22rem]">
        <nav aria-label={t("reader.pages")} className="no-scrollbar flex gap-2 overflow-auto p-1 lg:max-h-[75vh] lg:flex-col">
          {[null, ...story].map((p, i) => {
            const key = p ? pagePicture(p, draft).key : draft.picture;
            return (
              <button key={i} type="button" aria-current={i === page || undefined} onClick={() => go(i)} className={`grid w-20 shrink-0 gap-1 rounded-xl border p-1 text-xs lg:w-full ${i === page ? "border-indigo-600 ring-2 ring-indigo-600/30" : "border-line"}`}>
                <span className="relative grid h-12 place-items-center overflow-hidden rounded-lg bg-play-sky text-muted">{key ? <Picture name={key} className="p-0.5" whole /> : t("studio.desk.noPicture")}</span>
                <span className="text-ink">{i ? t("studio.pages.page", { n: i }) : t("reader.cover")}</span>
              </button>
            );
          })}
          <UIButton type="button" size="sm" variant="ghost" className="shrink-0" icon={<Plus aria-hidden="true" />} onClick={() => { setPage(pages.length); setWriting("page"); }}>{t("studio.desk.addPage")}</UIButton>
        </nav>
        <div className="grid gap-3">
          <PageSheet draft={draft} page={page} onPicture={() => setPicking(true)}
            onSentence={(id, text) => {
              const was = draft.sentences.find((s) => s.id === id);
              const next = withSentence(draft, id, text);
              if (next) change(next, t(was?.audio ? "studio.desk.lineNeedsVoice" : "studio.desk.saved"), km ? false : undefined);
            }}
            onRemove={(id) => {
              const i = pages[page - 1].findIndex((s) => s.id === id);
              // The next line takes over as the one that starts this page.
              change(withoutLines(draft, [id], i === 0 && page > 1 ? pages[page - 1][1]?.id : undefined), t("studio.desk.lineDeleted"));
            }} />
          <div className="flex items-center justify-between gap-2">
            <UIButton type="button" size="icon" variant="secondary" disabled={page === 0} aria-label={t("studio.desk.pageBefore")} icon={<ChevronLeft aria-hidden="true" />} onClick={() => go(page - 1)} />
            <b className="text-sm text-ink">{page ? t("studio.desk.pageOf", { page, pages: pages.length }) : t("reader.cover")}</b>
            <UIButton type="button" size="icon" variant="secondary" disabled={page >= pages.length} aria-label={t("studio.desk.pageAfter")} icon={<ChevronRight aria-hidden="true" />} onClick={() => go(page + 1)} />
          </div>
          {first ? (
            <Note tone="bad" title={t("studio.desk.thingsToFix", { count: problems.length })} text={first.text} action={t("studio.desk.takeMe")} onAction={() => fix(first)} />
          ) : <Note tone="good" title={t("studio.desk.nothingBroken")} text={t(book.live && !book.changed ? "studio.desk.childrenCan" : "studio.desk.canPublish")} />}
          {bare.length > 0 && <Note text={t("studio.desk.barePages", { count: bare.length })} action={t("studio.desk.goNext")} onAction={() => { setTab("page"); go(bare.find((n) => n > page) ?? bare[0]); }} />}
        </div>
        <UICard className="grid gap-4 p-3">
          <UITabs label={t("studio.desk.about")} value={tab} onChange={setTab} className="!gap-1"
            items={TABS.map((id) => ({ id, label: id === "page" ? (page ? t("studio.pages.page", { n: page }) : t("reader.cover")) : t(`studio.desk.tab.${id}`) }))} />
          {tab === "page" && <PagePanel book={book} page={page} change={change} onPicture={() => setPicking(true)} onPictures={() => setView("pictures")} onWrite={setWriting} onPage={go} />}
          {tab === "questions" && <QuestionsPanel book={book} page={page} open={openQ} onOpen={setOpenQ} onRecord={onRecord} />}
          {tab === "words" && <WordsPanel book={book} page={page} />}
          {tab === "voice" && <VoicePanel book={book} page={page} onRecord={onRecord} />}
          {tab === "book" && <BookPanel book={book} categories={categories} change={change} onGone={onGone} />}
        </UICard>
      </div>
      {picking && <PagePicture draft={draft} page={page} onEdit={book.edit} onClose={() => setPicking(false)} />}
      {writing && (
        <WriteLines draft={draft} title={t(writing === "page" ? "studio.desk.addPage" : "studio.desk.addLine")} onClose={() => setWriting(null)} onWrite={(text) => {
          const after = page ? pages[page - 1].at(-1)!.id : null;
          const next = withLines(draft, writing === "page" && page === 0 ? null : after, text, writing === "page");
          setWriting(null);
          if (next === draft) return;
          change(next, t("studio.desk.saved"), km ? false : undefined);
          if (writing === "page") setPage(page === 0 ? paginate(next).length : page + 1);
        }} />
      )}
      <UIDialog isOpen={listen} onClose={() => setListen(false)} title={t("studio.desk.heardTitle")} description={t("studio.desk.heardText")} confirmText={t("studio.desk.heardYes")} onConfirm={() => void publish()} />
    </div>
  );
}

function Note({ title, text, tone, action, onAction }: { title?: string; text: string; tone?: "good" | "bad"; action?: string; onAction?(): void }) {
  const look = tone === "good" ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : tone === "bad" ? "bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100" : "bg-surface-muted text-ink";
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3 text-sm ${look}`}>
      <p className="min-w-40 flex-1 [overflow-wrap:anywhere]">{title && <b className="block">{title}</b>}{text}</p>
      {action && <UIButton type="button" size="sm" variant="secondary" onClick={onAction}>{action}</UIButton>}
    </div>
  );
}

const Heading = ({ children }: { children: ReactNode }) => <h3 className="font-bold text-ink">{children}</h3>;

const Fold = ({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) => (
  <UIDisclosure heading={<b className="text-sm text-ink">{title}</b>} defaultOpen={defaultOpen}><div className="p-3 pt-0">{children}</div></UIDisclosure>
);

function WriteLines({ draft, title, onClose, onWrite }: { draft: Draft; title: string; onClose(): void; onWrite(text: string): void }) {
  const { t } = useT();
  const [text, setText] = useState("");
  return (
    <UIModal isOpen onClose={onClose} title={title} tone="plain" footer={<><UIButton type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</UIButton><UIButton type="button" disabled={!text.trim()} onClick={() => onWrite(text)}>{t("studio.desk.add")}</UIButton></>}>
      <UITextarea autoFocus rows={4} aria-label={t("studio.review.sentenceText")} lang={draft.language} className={fontOf(draft.language)} value={text} onChange={(e) => setText(e.target.value)} placeholder={t(draft.language === "km" ? "studio.field.storyHintKm" : "studio.field.storyHint")} />
    </UIModal>
  );
}

type Change = (next: Draft, message: string, sure?: boolean) => void;

function PagePanel({ book, page, change, onPicture, onPictures, onWrite, onPage }: { book: OpenBook; page: number; change: Change; onPicture(): void; onPictures(): void; onWrite(what: "line" | "page"): void; onPage(n: number): void }) {
  const { t } = useT();
  const { draft } = book;
  const pages = paginate(draft);
  const all = <UIButton type="button" size="sm" variant="secondary" icon={<Images aria-hidden="true" />} onClick={onPictures}>{t("studio.desk.allPictures")}</UIButton>;
  if (!page) return (
    <div className="grid gap-3">
      <Heading>{t("studio.desk.coverPicture")}</Heading>
      <div className="flex flex-wrap gap-2"><UIButton type="button" size="sm" variant="secondary" icon={<ImagePlus aria-hidden="true" />} onClick={onPicture}>{t("studio.desk.changePicture")}</UIButton>{all}</div>
      <TitleField book={book} />
      <p className="text-sm text-muted">{t("studio.desk.turnToChange")}</p>
    </div>
  );
  const sentences = layoutBook(draft).story[page - 1];
  const ids = pages[page - 1].map((s) => s.id);
  const picture = pagePicture(sentences, draft);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <UIButton type="button" size="sm" variant="secondary" icon={<ImagePlus aria-hidden="true" />} onClick={onPicture}>{t(picture.key ? "studio.desk.changePicture" : "studio.desk.addPicture")}</UIButton>{all}
      </div>
      <p className="text-sm text-muted">{t("studio.desk.pressSentence")}</p>
      <div className="flex flex-wrap gap-2">
        <UIButton type="button" size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={() => onWrite("line")}>{t("studio.desk.addLine")}</UIButton>
        <UIButton type="button" size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={() => onWrite("page")}>{t("studio.desk.addPageAfter")}</UIButton>
      </div>
      <PageTextBar page={{ n: page, ids, text: pageText(sentences), design: pageDesign(sentences), at: picture.at }} onText={(at, patch) => book.edit((d) => withPageChoice(d, at, patch))} />
      {draft.language === "km" && (
        <label className="flex items-start gap-3 rounded-2xl border border-line p-3 font-semibold text-ink">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600" checked={book.confirmed} onChange={(e) => book.setConfirmed(e.target.checked)} />{t("studio.desk.splitsChecked")}
        </label>
      )}
      <Fold title={t("studio.desk.wordSplits")} defaultOpen={draft.language === "km"}>
        <SplitsEditor draft={draft} page={page} onEdit={(next, split) => change(next, t("studio.desk.saved"), split && draft.language === "km" ? false : undefined)} />
      </Fold>
      <Fold title={t("studio.desk.movePage")}>
        <div className="flex flex-wrap gap-2">
          <UIButton type="button" size="sm" variant="secondary" disabled={page < 2} onClick={() => { change(joinPageToPrevious(draft, pages[page - 2].map((s) => s.id), ids), t("studio.desk.pageJoined")); onPage(page - 1); }}>{t("studio.desk.joinBefore")}</UIButton>
          {hasOwnPages(draft) && <UIButton type="button" size="sm" variant="secondary" onClick={() => change(withAutomaticPages(draft), t("studio.desk.saved"))}>{t("studio.desk.autoPages")}</UIButton>}
          <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" onClick={() => change(withoutLines(draft, ids, page > 1 ? pages[page]?.[0].id : undefined), t("studio.desk.pageDeleted"))}>{t("studio.desk.deletePage")}</UIButton>
        </div>
      </Fold>
    </div>
  );
}

function QuestionsPanel({ book, page, open, onOpen, onRecord }: { book: OpenBook; page: number; open: string | null; onOpen(id: string | null): void; onRecord(line?: string): void }) {
  const { t } = useT();
  const { draft } = book;
  const [source, setSource] = useState<Source>(libraryDefault);
  const maker = useQuestionMaker(book, source);
  const [adding, setAdding] = useState(false);
  const shortText = useShortText();
  const pages = paginate(draft);
  const here = page ? draft.questions.filter((q) => pageOfQuestion(draft, q, pages) === page) : [];
  const rest = draft.questions.filter((q) => !here.includes(q));
  const short = shortText(shortOf(draft), draft.questions.length);
  const list = (questions: typeof here) => <BookQuestions book={book} questions={questions} open={open} onOpen={onOpen} onRecord={onRecord} />;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <UIButton type="button" size="sm" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>{t("studio.desk.addQuestion")}</UIButton>
        {short && <UIButton type="button" size="sm" variant="secondary" isLoading={maker.making !== null} disabled={maker.making !== null || !draft.sentences.length} onClick={() => void maker.makeMissing()}>{t("studio.desk.writeMissing")}</UIButton>}
      </div>
      {short && <><p className="text-sm text-muted">{short}</p><DrafterSelect source={source} onSource={setSource} offline /></>}
      <AddQuestion book={book} maker={maker} isOpen={adding} onClose={() => setAdding(false)} onAdded={onOpen} />
      {page > 0 && <><Heading>{t(here.length ? "studio.desk.askedHere" : "studio.desk.nothingAsked")}</Heading>{list(here)}{rest.length > 0 && <Heading>{t("studio.desk.restOfBook")}</Heading>}</>}
      {list(rest)}
    </div>
  );
}

function WordsPanel({ book, page }: { book: OpenBook; page: number }) {
  const { t } = useT();
  const { draft } = book;
  const notes = draft.wordNotes ?? {};
  const listed = Object.keys(notes);
  const onPage = page ? wordsOf(draft, paginate(draft)[page - 1]) : [];
  const here = onPage.filter((w) => w in notes);
  const rest = listed.filter((w) => !here.includes(w));
  const none = listed.filter((w) => !notes[w].meaning).length;
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">{none ? t("studio.desk.wordsWithout", { count: none, total: listed.length }) : listed.length ? t("studio.desk.wordsAllHave") : t("studio.desk.wordsNone")}</p>
      {page > 0 ? <><Heading>{t("studio.desk.wordsHere")}</Heading><BookWords book={book} words={here} /><AddWords book={book} words={onPage.filter((w) => !(w in notes))} /></> : <p className="text-sm text-muted">{t("studio.desk.turnForWords")}</p>}
      {rest.length > 0 && <>{page > 0 && <Heading>{t("studio.desk.restOfBook")}</Heading>}<BookWords book={book} words={rest} /></>}
      <SuggestNotes draft={draft} onUse={(wordNotes) => book.edit((d) => ({ ...d, wordNotes }))} />
      <QuizToggles draft={draft} onInQuiz={(notesInQuiz) => book.edit((d) => ({ ...d, notesInQuiz }))} />
    </div>
  );
}

function VoicePanel({ book, page, onRecord }: { book: OpenBook; page: number; onRecord(line?: string): void }) {
  const { t } = useT();
  const { draft } = book;
  const lines = linesOf(draft);
  const done = lines.filter((l) => l.audio).length;
  return (
    <div className="grid gap-3">
      <UIProgressBar value={done} max={Math.max(1, lines.length)} tone="emerald" label={t("studio.desk.tab.voice")} caption={t("studio.desk.recordedOf", { done, total: lines.length })} />
      <UIButton type="button" icon={<Mic aria-hidden="true" />} disabled={!lines.length} onClick={() => onRecord()}>{t(!done ? "studio.desk.recordBook" : done === lines.length ? "studio.desk.listenOrChange" : "studio.desk.recordRest")}</UIButton>
      <p className="text-sm text-muted">{t("studio.desk.oneByOne")}</p>
      {page > 0 && <Heading>{t("studio.pages.page", { n: page })}</Heading>}
      {page > 0 && lines.filter((l) => l.page === page).map((l) => (
        <div key={l.key} className="flex items-start gap-2 border-t border-line pt-2 text-sm text-ink">
          <span lang={draft.language} className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${fontOf(draft.language)}`}>{l.say}</span>
          {l.audio && <UIButton type="button" size="icon" variant="secondary" aria-label={`${t("studio.desk.listen")}: ${l.say}`} icon={<Play aria-hidden="true" />} onClick={() => void playBookRecording(l.audio!)} />}
          <UIButton type="button" size="icon" variant="secondary" aria-label={`${t(l.audio ? "studio.desk.recordAgain" : "studio.desk.record")}: ${l.say}`} icon={<Mic aria-hidden="true" />} onClick={() => onRecord(l.key)} />
        </div>
      ))}
    </div>
  );
}

function TitleField({ book }: { book: OpenBook }) {
  const { t } = useT();
  const [text, setText] = useState(book.draft.title);
  useEffect(() => setText(book.draft.title), [book.draft.title]);
  // A book always has a name: an emptied box goes back to the one it had.
  return <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.field.title")}
    <UIInput lang={book.draft.language} className={fontOf(book.draft.language)} value={text} onBlur={() => { if (!text.trim()) setText(book.draft.title); }}
      onChange={(e) => { setText(e.target.value); if (e.target.value.trim()) book.edit((d) => ({ ...d, title: e.target.value })); }} /></label>;
}

const NEW_SHELF = "__new_shelf__";

function BookPanel({ book, categories, change, onGone }: { book: OpenBook; categories: readonly string[]; change: Change; onGone(): void }) {
  const { t } = useT();
  const notify = useNotify();
  const grade = useGrade();
  const { draft } = book;
  const need = draft.questionCounts ?? BANDS[draft.band];
  const [newShelf, setNewShelf] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [writing, setWriting] = useState<string | null>(null);
  const suggest = async () => {
    setAsking(true);
    setProblem("");
    try {
      const got = await requestAiStory({ provider: providerOf(libraryDefault()), language: draft.language, band: draft.band, idea: "", story: draft.sentences.map((s) => s.text).join("\n"), takeawayOnly: true });
      if (!got.takeaway) throw new Error(t("studio.error.storyWriterFailed"));
      book.edit((d) => ({ ...d, learningTakeaway: got.takeaway }));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t("studio.error.storyWriterFailed"));
    } finally {
      setAsking(false);
    }
  };
  return (
    <div className="grid gap-3">
      <TitleField book={book} />
      <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.desk.grade")}
        <UISelect value={draft.band} onChange={(e) => { const band = e.target.value as Band; book.edit((d) => ({ ...d, band, ages: BANDS[band].ages })); }}>{LEVELS.map((b) => <option key={b} value={b}>{grade(b)}</option>)}</UISelect></label>
      <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.col.shelf")}
        <UISelect value={newShelf ? NEW_SHELF : draft.category ?? ""} onChange={(e) => { const v = e.target.value; setNewShelf(v === NEW_SHELF); book.edit((d) => ({ ...d, category: v === NEW_SHELF ? undefined : v || undefined })); }}>
          <option value="">{t("studio.field.noShelf")}</option>
          {[...new Set([...categories, ...(draft.category && !newShelf ? [draft.category] : [])])].map((c) => <option key={c} value={c}>{c}</option>)}
          <option value={NEW_SHELF}>{t("studio.field.newShelf")}</option>
        </UISelect>
        {newShelf && <UIInput autoFocus maxLength={40} aria-label={t("studio.field.newShelfName")} placeholder={t("studio.field.newShelfName")} value={draft.category ?? ""} onChange={(e) => book.edit((d) => ({ ...d, category: e.target.value || undefined }))} />}
      </label>
      <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.desk.learn")}
        <UITextarea rows={3} lang={draft.language} className={fontOf(draft.language)} value={draft.learningTakeaway ?? ""} placeholder={t("studio.summary.takeawayHint")} onChange={(e) => book.edit((d) => ({ ...d, learningTakeaway: e.target.value || undefined }))} /></label>
      <div><UIButton type="button" size="sm" variant="secondary" isLoading={asking} disabled={asking || !draft.sentences.length} onClick={() => void suggest()}>{t("studio.desk.suggest")}</UIButton></div>
      {problem && <UIFlashMessage type="error" message={problem} />}
      <Fold title={t("studio.desk.agesTopics")}>
        <div className="grid gap-3">
          <p className="text-sm text-muted">{t(draft.language === "km" ? "studio.desk.inKhmer" : "studio.desk.inEnglish")} · <span className="font-mono text-xs">{book.id}</span></p>
          <UIAgePicker value={bookAges(draft)} onChange={(ages) => book.edit((d) => ({ ...d, ages }))} />
          <UITopicPicker value={draft.topics} implied={bookTopics({ category: draft.category })} onChange={(topics) => book.edit((d) => ({ ...d, topics: topics.length ? topics : undefined }))} />
        </div>
      </Fold>
      <Fold title={t("studio.desk.howMany")}>
        <p className="mb-2 text-sm text-muted">{t("studio.field.targetNote")}</p>
        <div className="grid grid-cols-2 gap-2">
          {(["understand", "words", "spell", "match"] as const).map((part) => {
            const max = part === "match" ? MATCH_MAX_QUESTIONS : TARGET_MAX;
            return <label key={part} className="grid gap-1 text-sm font-semibold text-ink">{t(`library.part.${part}`)}
              <UIInput type="number" min={0} max={max} value={need[part] ?? 0} onChange={(e) => { const n = Math.max(0, Math.min(max, Math.round(Number(e.target.value)) || 0)); book.edit((d) => ({ ...d, questionCounts: { ...(d.questionCounts ?? BANDS[d.band]), [part]: n } })); }} /></label>;
          })}
        </div>
      </Fold>
      <PublishChecklist verdict={book.verdict} need={need} draft={draft} confirmed={book.confirmed} />
      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <UIButton type="button" size="sm" variant="secondary" onClick={() => setWriting(draft.sentences.map((s) => s.text.trim()).join("\n"))}>{t("studio.desk.wholeStory")}</UIButton>
        {book.live && <UIButton type="button" size="sm" variant="secondary" onClick={async () => { const bad = await book.unpublish(); if (bad === null) notify(t("studio.desk.offShelf", { count: 1 })); else setProblem(bad || t("studio.error.generic")); }}>{t("studio.desk.takeOff")}</UIButton>}
        <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" onClick={() => setDeleting(true)}>{t("studio.desk.deleteBook")}</UIButton>
      </div>
      <UIDialog isOpen={deleting} onClose={() => setDeleting(false)} variant="danger" title={t("studio.confirmDelete.title", { count: 1 })} description={t("studio.confirmDelete.one", { title: draft.title })} confirmText={t("studio.publish.delete")}
        onConfirm={async () => { try { await book.flush(); await deleteBook(book.id); onGone(); } catch (e) { setProblem(e instanceof Error ? e.message : t("studio.error.generic")); } }} />
      {writing !== null && (
        <UIModal isOpen onClose={() => setWriting(null)} title={t("studio.desk.wholeStory")} maxWidth="max-w-2xl" tone="plain"
          footer={<><UIButton type="button" variant="secondary" onClick={() => setWriting(null)}>{t("common.cancel")}</UIButton><UIButton type="button" disabled={!writing.trim()} onClick={() => {
            const next = withStory(draft, writing);
            setWriting(null);
            change(next.draft, t("studio.desk.storyChanged", { added: next.added, removed: next.removed }), draft.language === "km" && next.added ? false : undefined);
          }}>{t("studio.desk.saveStory")}</UIButton></>}>
          <p className="mb-3 text-sm text-muted">{t("studio.desk.wholeStoryNote")}</p>
          <StoryText language={draft.language} band={draft.band} text={writing} onText={setWriting} />
        </UIModal>
      )}
    </div>
  );
}
