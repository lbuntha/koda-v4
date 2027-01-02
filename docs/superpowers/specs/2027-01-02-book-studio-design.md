# Book Studio: review, record, questions, words

Approved 2027-01-02 from the mock. Purpose (owner): easy to review books and
record their voice, and easy to manage questions and word meanings.

## The four jobs (first page)

| Job | What it opens | Done when |
|---|---|---|
| Review | The unread books of a grade, read like a child, one after another | Each is marked Looks right or Needs work, then published together |
| Record | One line at a time in big letters, story then questions | Stop keeps the take and moves to the next line with no voice |
| Questions | Every question of every book, searched and changed in place | No book is short of its goal |
| Words | Every word children can tap, its meaning written once for many books | Each word has a meaning in each book |

Below them: what else waits (ready to publish, needs work, live books with
edits), then all books as cover cards with search (title and story words),
language, grade, filters, and tick-several actions.

## Rules

- A review mark belongs to what was read. It is stored with a fingerprint of
  the story, pictures and questions, so changing those asks for a new read;
  recording a voice, writing a meaning or moving shelf does not.
- Marking never touches `updatedAt`, so a mark is not an "edit".
- Nothing reaches children except by Publish, and the server runs every check
  again, one book at a time, for a bulk publish too.
- A meaning is stored in each book (`wordNotes`), not in a shared dictionary.
  The Words page writes it to the ticked books; a book may keep its own.
- Changing a question's words removes its recording, as before.
- The editor saves by itself a moment after a change. Each save carries the
  version it started from; a book changed elsewhere is refused, never covered.
- A creator sees and changes only their own books.

## Approaches considered

1. Keep the seven steps and restyle them: cheapest, but review and recording
   stay one book at a time behind steps. Not chosen.
2. New pages around the existing tools (chosen): question fields, picture
   drawer, AI voices, Hall and reports are reused; the steps go away.
3. A separate collection for words and questions: fast to search, but two
   copies that could disagree with the book. Not chosen; the book stays the
   only source and the server reads small projections.

## Server

Each row's stored `summary` gains lines without voice, pages without picture,
missing questions, words without meaning, whether it can publish, and the mark.
`v` on the summary makes older rows redo themselves at start.

- `GET /library/studio/jobs`, `/studio/questions`, `/studio/words`
- `POST /library/studio/words` (one word, many books), `/studio/bulk`
- `PUT /library/drafts/{id}/review`
