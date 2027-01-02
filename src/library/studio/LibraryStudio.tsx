import { useEffect, useRef, useState } from "react";
import { UITabs } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { usePermissions, useSession } from "../../lib/sync";
import { fetchStudioMeta, type BookSummary, type StudioMeta } from "../api";
import { BookStore } from "../bookStore";
import { BookEditor } from "./BookEditor";
import { NotifyProvider, WithBook, useNotify } from "./desk";
import { HallStudio } from "./HallStudio";
import { QuestionsPage } from "./QuestionsPage";
import { RecordRun } from "./RecordRun";
import { ReviewRun, type Run } from "./ReviewRun";
import { NewBook } from "./StoryBox";
import { StudioHome, allBooks, usePublish } from "./StudioHome";
import { savesSettled } from "./useOpenBook";
import { WordsPage } from "./WordsPage";

/**
 * The Book Studio. Four jobs — review, record, questions, words — and a page
 * for one book. Each place remembers the one it was opened from, so Back from
 * recording goes to the book being read, not to the front page.
 */

type Place =
  | { at: "home" }
  | { at: "review"; run: Run }
  | { at: "record"; books: Array<Pick<BookSummary, "id" | "title" | "language">>; i: number; line?: string }
  | { at: "questions"; short: boolean }
  | { at: "words"; band: string }
  | { at: "book"; id: string };

export function LibraryStudio() {
  const session = useSession();
  const account = session?.userId || session?.email;
  return <NotifyProvider><Studio key={account} account={account} /></NotifyProvider>;
}

function Studio({ account }: { account?: string }) {
  const { t } = useT();
  const notify = useNotify();
  const publish = usePublish();
  const { can } = usePermissions();
  const [meta, setMeta] = useState<StudioMeta | null>(null);
  const [trail, setTrail] = useState<Place[]>([{ at: "home" }]);
  const [hall, setHall] = useState(false);
  const [starting, setStarting] = useState(false);
  const here = trail[trail.length - 1];
  const from = trail[trail.length - 2];
  useEffect(() => { fetchStudioMeta().then(setMeta).catch(() => setMeta(null)); }, []);

  const go = (place: Place) => { setTrail((x) => [...x, place]); window.scrollTo?.(0, 0); };
  const swap = (place: Place) => setTrail((x) => [...x.slice(0, -1), place]);
  const home = () => { setTrail([{ at: "home" }]); window.scrollTo?.(0, 0); };
  const back = () => { setTrail((x) => (x.length > 1 ? x.slice(0, -1) : x)); window.scrollTo?.(0, 0); };
  const backLabel = t(from?.at === "review" ? "studio.desk.backToReading" : from?.at === "book" ? "studio.desk.backToBook" : from?.at === "questions" ? "studio.desk.backToQuestions" : "studio.desk.allBooks");

  // The children's shelf on this device follows what was published here.
  const visited = useRef(false);
  useEffect(() => {
    if (here.at !== "home") visited.current = true;
    else if (visited.current) void savesSettled().then(() => BookStore.refresh());
  }, [here.at]);

  const review = async (band: string) => {
    const books = await allBooks({ status: "read", band, sort: "title" });
    if (books.length) go({ at: "review", run: { books, marks: {}, at: books[0].id } });
  };
  const record = async (band: string) => {
    const books = await allBooks({ status: "silent", band, sort: "title" });
    // Books children can already open come first.
    books.sort((a, b) => Number(b.status === "published") - Number(a.status === "published"));
    if (books.length) go({ at: "record", books, i: 0 });
  };
  const recordOne = (book: { id: string; title?: string; language?: BookSummary["language"] }, line?: string) =>
    go({ at: "record", books: [{ id: book.id, title: book.title ?? "", language: book.language ?? "en" }], i: 0, line });

  /** A book changed in the editor is read again: what was said was about the older one. */
  const editFrom = (run: Run, id: string) => {
    const { [id]: _said, ...marks } = run.marks;
    swap({ at: "review", run: { ...run, marks, at: id } });
    go({ at: "book", id });
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-6">
      {here.at === "home" && (() => {
        const tabs = can("system:write") ? (
          <UITabs label={t("studio.hall.title")} value={hall ? "hall" : "books"} onChange={(v) => setHall(v === "hall")} items={[{ id: "books", label: t("studio.hall.tabBooks") }, { id: "hall", label: t("studio.hall.tab") }]} />
        ) : undefined;
        return hall ? <div className="grid gap-4">{tabs}<HallStudio /></div> : (
          <StudioHome meta={meta} tabs={tabs} onOpen={(id) => go({ at: "book", id })} onNew={() => setStarting(true)} onReview={review} onRecord={record}
            onQuestions={(short) => go({ at: "questions", short })} onWords={(band) => go({ at: "words", band })} />
        );
      })()}
      {here.at === "review" && (
        <ReviewRun run={here.run} account={account} onHome={home} onRun={(run) => swap({ at: "review", run })} onEdit={(id) => editFrom(here.run, id)}
          onRecord={(id, line) => recordOne(here.run.books.find((b) => b.id === id) ?? { id }, line)}
          onPublish={async (ids) => { await publish(here.run.books.filter((b) => ids.includes(b.id))); home(); }} />
      )}
      {here.at === "record" && <RecordRun books={here.books} at={here.i} line={here.line} account={account} backLabel={backLabel} onBack={back} onAt={(i) => swap({ ...here, i, line: undefined })} />}
      {here.at === "questions" && <QuestionsPage account={account} show={here.short ? "short" : "all"} onHome={home} onOpen={(id) => go({ at: "book", id })} onRecord={(id, line) => recordOne({ id }, line)} />}
      {here.at === "words" && <WordsPage band={here.band} onHome={home} />}
      {here.at === "book" && (
        <WithBook key={here.id} id={here.id} account={account}>
          {(book, reports) => <BookEditor book={book} reports={reports} categories={meta?.categories ?? []} backLabel={backLabel} onBack={back} onRecord={(line) => recordOne({ id: book.id }, line)}
            onGone={() => { notify(t("studio.deleted", { count: 1 })); home(); }} />}
        </WithBook>
      )}
      {starting && <NewBook account={account} onClose={() => setStarting(false)} onMade={(id) => { setStarting(false); go({ at: "book", id }); }} />}
    </div>
  );
}

export default LibraryStudio;
