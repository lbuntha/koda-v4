# Child pages redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (owner asked to start now; native execution). Steps use checkbox (`- [ ]`) syntax.

**Goal:** The learner side of Koda follows the owner's mockup: Home · Learn · Collections · Friends, a clean Home, subject tiles in Learn, and two new pages.

**Architecture:** Change the real screens in place. Nav rows come from the server menu (`server/app/menu_defaults.py`), so Collections and Friends are new rows there; the child shell (`childLayout`) shows only the four learner rows plus a profile card. Home keeps its data (Today plan, `ChildProgressCard`) and gains an art hero slot and subject-catalog strengths. Collections reuses `lib/badges`; Friends composes the leaderboard, the study feed and group rooms.

**Tech Stack:** React 19 + TypeScript, Tailwind via `themeSystem`, `UI*` components, Vitest + Testing Library, FastAPI/Mongo menu seed.

**Spec:** `docs/superpowers/specs/2026-12-05-child-pages-redesign-design.md`

## Global Constraints

- Theme only: `themeSystem`, `UI*`, semantic tokens (`text-ink`, `bg-surface`, `border-line`); no raw slate.
- No yellow/amber/orange anywhere; no emoji (art ids instead).
- Icon tones only from cyan, indigo, purple, pink, emerald.
- Every new string has keys in `en.json` **and** `km.json` (i18n test enforces).
- Phone first: on 390px, Today's Plan starts on the first screen.
- Learner layout = session role `child` **or** `student` (owner: "for user as well").
- Collections and Friends rows: visible to any account with `learner:read`; Friends replaces the Leaderboard row (the leaderboard lives inside Friends).
- Do not push to GitHub or the VPS (owner, 2026-12-05).
- After menu or art changes: `npm run art:seed` and `docker compose restart api`.

## Review Focus

1. A learner with no lessons done: ring shows a welcome line, Strengths hidden — not "0%" and an empty box.
2. A learner whose age gives no grade (no `viewer.age`): progress falls back to the lowest grade with lessons, never "1/309".
3. Parent has sharing off: Friends still shows Play together and the learner's own leaderboard row, no feed.
4. Owner never replaces `home-hero`: placeholder art draws, mascot still sits on it.
5. Old Leaderboard deep link / stored `activeTab: "leaderboard"` still opens (Friends page or Leaderboard page).

---

### Task 1: Menu rows and learner nav

**Files:**
- Modify: `server/app/menu_defaults.py` (add `collections` order 22, `friends` order 23, both `requires: "learner:read"`; drop the `leaderboard` row so `prune_orphans` removes it — check `prune_orphans` keeps a TabId that still exists; if it would break Leaderboard deep links, keep the row with `roles` of adults instead)
- Create: `src/assets/svg/menu/menu-collections.svg`, `src/assets/svg/menu/menu-friends.svg` (same style as `menu-home.svg`: 100×100, flat fills, no yellow); add both to `menu.art.test.ts` list
- Modify: `src/components/navTabs.ts` (`"collections" | "friends"`), `src/data/sidebarNav.json`, `src/components/navRecord.ts`
- Modify: `src/App.tsx` (`childLayout = role === "child" || role === "student"`; render pages for the two tabs)
- Test: `src/components/navRecord.test.ts` (or existing nav test)

**Interfaces:**
- Produces: `LEARNER_TABS = ["home","game","collections","friends"] as const` in `navRecord.ts`; `splitTabs(items, { learner })` returns those four as `primary` when `learner` is true.

- [ ] Test: `splitTabs(items, { learner: true }).primary.map(i => i.id)` equals `["home","game","collections","friends"]`; adult split unchanged.
- [ ] Implement; sidebar in `childLayout` lists only `LEARNER_TABS` rows, then a divider and a **Koda Family** row when the session belongs to a family with a parent (opens the existing parent gate / family switch), with `AccountMenu variant="rail"` as the profile card (avatar, name, "Grade N").
- [ ] Server: `pytest tests/test_menu*.py -q` in the api container passes; seed + restart.
- [ ] Run `npx vitest run src/components src/assets/svg/menu` → pass.

### Task 2: Home — hero slot, greeting, progress, strengths

**Files:**
- Create: `src/assets/svg/home/home-hero.svg` (wide 16:5 scene: sky gradient, soft hills, trees; theme sky/emerald/violet only; empty right third for Koda)
- Modify: `src/components/Home.tsx` child branch (hero = `SvgAsset id="home-hero"` filling `.child-home-hero`, mascot on top when `allows("ui.kodaMascot")`; replace the 👋 with `UIArtIcon id="kit-hand"`)
- Modify: `src/components/learn/ChildLearning.tsx`
- Modify: `src/index.css` (`.child-home-hero` loses its border/background colour fill — the art is the background)
- Test: `src/components/learn/childLearning.test.tsx` (new)

**Interfaces:**
- Produces: `childStrengths(done: CourseLesson[], skills: Map<string, SkillCatalogEntry>, catalog: SubjectCatalog): Subject[]` — top 3 subject ids by finished-lesson count, ties by catalog order; `[]` unless ≥2 subjects have a finished lesson.
- Produces: `ChildProgressCard({ completed, total, grade, strengths: Subject[] })`; `completed === 0` shows `t("childLearning.progressWelcome")` instead of the ring percent.

- [ ] Tests: `childStrengths` returns `[]` for one subject; returns 3 ordered by count for four subjects; card shows welcome text at 0; card shows "Grade 2" and "3/10".
- [ ] Implement; grade fallback: `gradeForAge(...) ?? lowest lessonGrade` among teaching lessons (fixes "1/309").
- [ ] Strength chips are buttons → `onOpenSubject(subjectId)` (wired in Task 3; until then opens Learn).
- [ ] Run scoped tests → pass; check `localhost:3001` at 390 / 820 / 1440.

### Task 3: Learn — subject chips and tiles

**Files:**
- Modify: `src/lib/subjects.ts` (`Subject { id; name; icon?: string; tone?: LessonIconTone }`, validated: icon matches `^[a-z0-9-]+$`, tone in `lessonIconTones`)
- Modify: `src/components/SkillCatalogPage.tsx` or subject admin page (icon + tone pickers)
- Create: `src/components/learn/LearnTiles.tsx`
- Modify: `src/components/learn/LearnHub.tsx` (tiles + chips replace the Think·Read·Write segment; `LearnCategory` and deep links unchanged)
- Test: `src/components/learn/learnTiles.test.tsx`

**Interfaces:**
- Produces: `learnTiles(catalog, visibleSkills, courses): LearnTile[]` with `LearnTile = { id: string; kind: "subject" | "books" | "trace" | "course"; label: string; icon: string; tone: LessonIconTone }`; subjects with no visible skill are left out.
- Produces: `LearnHub` prop `subject?: string` (filter for the lesson list).

- [ ] Tests: tiles = visible subjects + Reading + Writing & Drawing + one per registered course; chip "All" shows all tiles; a subject tile opens lessons filtered by `subjectId`.
- [ ] Implement with `UINavTile` if it fits, 2 cols phone / 3 cols `sm:`.
- [ ] Scoped tests + browser check.

### Task 4: Collections page

**Files:**
- Create: `src/components/collections/CollectionsPage.tsx`, `src/lib/badgeFigures.ts` (`useBadgeFigures(): BadgeFigures`, extracted from `AchievementsModal` and used by both)
- Modify: `src/lib/badges.ts` `BADGE_DEFAULTS` (+ critter and quest-crew rules: `art:critter-*`, `art:quest-*`, thresholds xp 500/1000, streak 3/7/14, stars 10/25/50 — owner can edit in Admin → Badges)
- Test: `src/components/collections/collections.test.tsx`

- [ ] Tests: earned card shows art in full colour and its description; locked card shows `standing / threshold` and a `UIRewardProgress`; grid order follows `badgeShelf`.
- [ ] Implement: header count "N of M collected", grid 2 cols phone / 3–4 wider, tap earned → `UIModal` big view with `kit/motion` pop (reduced motion respected).
- [ ] Scoped tests + browser check.

### Task 5: Friends page

**Files:**
- Create: `src/components/friends/FriendsPage.tsx`
- Modify: `src/components/Home.tsx` (study feed leaves Home), `src/App.tsx` (`onPlayTogether` → `setRoomCode(""); setRebusOpen(true); setActiveTab("game")`)
- Test: `src/components/friends/friends.test.tsx`

- [ ] Tests: shows Play together button calling `onPlayTogether`; shows the leaderboard section; feed section absent when the feed returns nothing / sharing off.
- [ ] Implement sections: Play together card, This week (`LeaderboardPage` content), Learning near you (`StudyFeedCard`).
- [ ] Scoped tests + browser check.

### Task 6: Gate

- [ ] `npx tsc --noEmit` (only the known `LibraryPage.test.tsx` error), `npm run lint` 0 errors, scoped suites for touched folders, `src/lib/i18n` test.
- [ ] Browser: learner account at 390, 820, 1440 — Home, Learn, Collections, Friends; dark mode once.
- [ ] Update memory; no push.
