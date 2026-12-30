export type ButtonVariant =
  | "primary"
  | "secondary"
  | "success"
  | "danger"
  | "warning"
  | "ghost"
  | "outline"
  | "glass"
  | "light";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "step" | "choice";

export type CardVariant = "default" | "glass" | "bordered" | "interactive";
export type BadgeVariant = "primary" | "success" | "warning" | "danger" | "info" | "neutral";
export type FlashType = "info" | "success" | "warning" | "error";
export type TypographyVariant = "h1" | "h2" | "h3" | "h4" | "body" | "body-sm" | "caption" | "subtitle";
export type StatTone = "primary" | "streak" | "success" | "danger";
export type SurfaceVariant = "default" | "glass" | "bordered" | "interactive";
/**
 * `premium` is a lock a grown-up can open, `locked` is one only work opens.
 *
 * Kept apart because they are answered differently and a child can tell: a grey
 * padlock means "not yet, keep going", and pressing it does nothing. A violet
 * one means "this is on the plan" — it presses, and says so.
 */
export type PathNodeState = "completed" | "current" | "available" | "locked" | "premium";
export type KidMessageTone = "correct" | "tryAgain" | "hint" | "celebrate" | "nudge";
export type AnswerFlashTone = "correct" | "tryAgain";
export type QuizStepState = "now" | "done" | "next";
export type QuizChoiceState = "idle" | "right" | "wrong" | "rest";
export type FieldSize = "sm" | "md" | "lg";

/**
 * Central Theme & Design System Function/Utility Engine
 * Manages standard design tokens and styles for buttons, cards, badges, 
 * flash messages, modals, dialogues, data tables, and typography across the app.
 */
/** The colours a learner subject may wear. */
export type SubjectTint = "cyan" | "indigo" | "purple" | "pink" | "emerald";

/**
 * How a menu name looks, on the computer's rail, the phone's bar and the phone's
 * tiles alike. The capitals are only here, so a stored name is written normally.
 */
export const MENU_NAME = "uppercase tracking-[0.02em]";

export const themeSystem = {
  /* One spacing scale, 4px-based. Every surface picks its padding and every
     stack picks its gap from here, so rhythm stays consistent as pages grow.
       page 16/24 · card 16/20 · cardSm 12/16 · section 20 · grid 12 · stack 10 */
  spacing: {
    page: "p-4 lg:p-6",
    section: "space-y-5",
    grid: "gap-3",
    card: "p-4 sm:p-5",
    cardSm: "p-3 sm:p-4",
    stack: "space-y-2.5",
    row: "gap-3",
  },

  /**
   * One typed-in field, drawn from the theme rather than from slate shades.
   *
   * Nine screens had each written their own copy of
   * `bg-white … dark:bg-slate-800 border-slate-200 dark:border-slate-700`, which
   * is exactly what `index.css` asks components not to do: a second definition
   * of the surface, drifting the moment the palette moves. It showed: on a phone
   * in dark mode every input was a grey box sitting on a surface that was not
   * grey — the PIN prompt worst of all, because it is four big digits in the
   * middle of an otherwise empty dialog.
   *
   * The fill is transparent rather than `bg-surface`, so a field takes the
   * colour of whatever it is drawn on — a card, a modal, a muted well — instead
   * of asserting one and being wrong on two of the three.
   *
   * `size` is the target, not the type scale: `md` is the 48px row a parent taps
   * on a phone, `sm` the compact control that belongs inside a dense admin row.
   */
  field: (size: FieldSize = "md", className: string = "") => {
    const sizes: Record<FieldSize, string> = {
      sm: "px-3 py-1.5 text-xs",
      md: "w-full h-12 px-3.5 text-[15px]",
      lg: "w-full px-3 py-2.5 text-sm",
    };
    return [
      "bg-transparent border-2 border-line rounded-xl text-ink placeholder:text-muted/70",
      "outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10",
      "disabled:opacity-60",
      sizes[size],
      className,
    ]
      .filter(Boolean)
      .join(" ");
  },

  /* Light-first with `dark:` overrides. Solid variants keep the same fill in both
     themes — the surface behind them changes, so the fill does not need to. The
     focus ring's offset must track the surface, or it disappears in dark. */
  button: (variant: ButtonVariant = "primary", size: ButtonSize = "md", className: string = "") => {
    /* Depth is geometry, not blur: a 4px darker bottom edge that compresses to
       2px on press, so the control reads as physically pushed. */
    /*
     * Not monospace, and not shouting.
     *
     * The base used to force `font-mono uppercase tracking-wider` on every
     * button in the app. On an operator console that reads as deliberate; on
     * the controls a five-year-old taps — "CHECK", "SHOW ME", "LEFT HAS MORE" —
     * it is a developer's aesthetic applied to a child's product, and uppercase
     * is measurably harder to read for anyone still learning letterforms.
     *
     * The weight and the pushable geometry stay: those are what make it read as
     * a button. Only the typeface and the casing change.
     */
    const base =
      "inline-flex items-center justify-center font-black tracking-tight transition-all duration-100 rounded-2xl cursor-pointer border-2 border-b-4 active:border-b-2 active:translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:active:border-b-4 [&>svg]:shrink-0";

    /*
     * The size scale, and what each one is for.
     *
     *   sm     a secondary action beside something else — Back, Cancel, a filter
     *   md     the default: any action that is the point of the block it is in
     *   lg     one per screen at most, the thing the page exists to do
     *   icon   a square control whose glyph is the whole label
     *   step   a stepper's + and −
     *   choice an answer tile a child taps
     *
     * `pointer-coarse:min-h-11` is the touch-target floor, and it is on the
     * scale rather than on the pages because a control that is 34px high on a
     * tablet is a bug wherever it appears. `sm` is 34px and `icon` 42px from
     * padding alone — both under the 44px a finger needs, and `sm` is by far
     * the most-used size in the app, so every dialog's Cancel and every list
     * row's action missed the floor at once. The variant keys off the *input
     * device*, not the viewport: a tablet is a wide screen with fat fingers,
     * and a breakpoint would have left it at 34px. On a mouse nothing moves.
     *
     * `step` and `choice` already set their own heights above the floor, and
     * `md`/`lg` clear it on padding, so this is only needed on the two.
     */
    const sizes = {
      sm: "px-3 py-1.5 text-xs gap-1.5 pointer-coarse:min-h-11 [&>svg]:w-3.5 [&>svg]:h-3.5",
      md: "px-4 py-2.5 text-sm gap-2 [&>svg]:w-4 [&>svg]:h-4",
      lg: "px-6 py-3.5 text-base gap-2.5 [&>svg]:w-5 [&>svg]:h-5",
      icon: "p-2.5 gap-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&>svg]:w-4 [&>svg]:h-4",
      /* A stepper's + and −, which `icon` was never the right size for: it is
         built around a 16px glyph and lands at 36px square, so on a phone two
         of them sat a thumb's width apart and neither could be hit reliably.
         48px clears the 44px target floor with the glyph scaled to match, and
         stops there — a stepper is a control beside the number it changes, not
         the thing on screen a child is meant to look at. */
      step: "w-12 h-12 sm:w-14 sm:h-14 text-2xl leading-none gap-0 p-0 [&>svg]:w-5 [&>svg]:h-5",
      /* Answer tiles a child taps: square, large type, a comfortable target. */
      choice: "w-14 h-14 sm:w-16 sm:h-16 text-xl sm:text-2xl gap-0 p-0",
    };

    const variants = {
      primary:
        "bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-700 focus-visible:ring-indigo-500",
      secondary:
        "bg-white hover:bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-900 focus-visible:ring-slate-400",
      success:
        "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700 focus-visible:ring-emerald-500",
      danger:
        "bg-rose-600 hover:bg-rose-500 text-white border-rose-700 focus-visible:ring-rose-500",
      /* Rose, not amber: Koda uses no yellow — it is hard to read. */
      warning:
        "bg-rose-500 hover:bg-rose-400 text-white border-rose-700 focus-visible:ring-rose-500",
      ghost:
        "bg-transparent hover:bg-slate-100 text-slate-500 dark:hover:bg-slate-800/60 dark:text-slate-400 border-transparent focus-visible:ring-slate-400",
      outline:
        "bg-transparent hover:bg-indigo-50 text-indigo-600 border-indigo-300 dark:hover:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800 focus-visible:ring-indigo-500",
      /* The second action on a coloured banner: see-through white, so the
         banner's colour shows through and the white button beside it stays
         the one to press. */
      /* White with the primary colour in the glyph: the arrow on a card, which
         should be easy to find without outshouting the card's own picture. */
      light:
        "bg-white hover:bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-indigo-300 dark:border-slate-900 focus-visible:ring-indigo-500",
      glass:
        "bg-white/20 hover:bg-white/30 text-white border-white/30 backdrop-blur-sm focus-visible:ring-white",
    };

    return `${base} ${sizes[size]} ${variants[variant]} ${className}`;
  },

  linkButton: (className: string = "") => [
    "inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-bold text-muted",
    "transition-colors hover:bg-indigo-50 hover:text-ink",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-50",
    className,
  ].filter(Boolean).join(" "),

  card: (variant: CardVariant = "default", className: string = "") => {
    const base = "rounded-2xl transition-all duration-200";
    const variants = {
      default: "bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800",
      glass: "bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/80",
      bordered: "bg-transparent border-2 border-slate-300 dark:border-slate-700",
      interactive: "bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 cursor-pointer",
    };

    return `${base} ${variants[variant]} ${className}`;
  },

  badge: (variant: BadgeVariant = "primary", className: string = "") => {
    const base = "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide";
    const variants = {
      primary: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60",
      success: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60",
      warning: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
      danger: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
      info: "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60",
      neutral: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700",
    };

    return `${base} ${variants[variant]} ${className}`;
  },

  flash: (type: FlashType = "info", className: string = "") => {
    const base = "p-4 rounded-2xl border-2 flex items-start gap-3 transition-all";
    const types = {
      info: "bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-900/60 text-sky-900 dark:text-sky-200",
      success: "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200",
      warning: "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200",
      error: "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200",
    };
    return `${base} ${types[type]} ${className}`;
  },

  typography: (variant: TypographyVariant = "body", className: string = "") => {
    const variants = {
      h1: "text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white",
      h2: "text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white",
      h3: "text-xl md:text-2xl font-semibold text-slate-800 dark:text-slate-100",
      h4: "text-lg font-semibold text-slate-800 dark:text-slate-200",
      body: "text-base text-slate-700 dark:text-slate-300 leading-relaxed",
      "body-sm": "text-sm text-slate-600 dark:text-slate-400 leading-normal",
      caption: "text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider",
      subtitle: "text-sm font-medium text-indigo-600 dark:text-indigo-400 tracking-wide",
    };
    return `${variants[variant]} ${className}`;
  },

  /*
   * One border for the whole table (the wrapper) and one line under the
   * header — that is all. Rows used to carry a bottom border each, which on
   * anything longer than a handful of rows reads as a grid rather than a
   * list. Rows are told apart by a faint zebra tint instead (`rowZebra`),
   * which a reader's eye uses to track across a wide row without adding a
   * line every few pixels; the hover tint on top of it is what says "this one
   * is interactive". Colours are the app's shared tokens (`border-line`,
   * `text-ink`, `bg-surface*`), not a separate slate palette, so a table
   * matches whatever theme and dark mode the rest of the page is in.
   */
  table: {
    wrapper: "w-full overflow-x-auto overflow-hidden rounded-xl border border-line bg-surface",
    table: "w-full text-left border-collapse text-sm",
    header: "bg-surface-muted border-b border-line text-muted font-semibold px-4 py-3 uppercase tracking-wider text-xs",
    row: "hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30 transition-colors",
    /** Every other row, so a wide row is easy to track without a line under each one. */
    rowZebra: "bg-surface-muted/40",
    cell: "px-4 py-3 text-ink",
  },

  /*
   * Every dialog in the app, and the one decision behind all of them: below
   * `rail:` a dialog is a bottom sheet, from `rail:` up it is a centred window.
   *
   * A centred box with a tiny × in its corner is a desktop idiom. On a phone it
   * lands in the middle of the glass, out of reach of the thumb holding the
   * device, and the control that dismisses it is the smallest thing on screen.
   * The sheet is the phone's own answer: it arrives from the edge the thumb is
   * already resting on, and it is the shape every other app on the device uses
   * for exactly this. That matters most for the two dialogs a *child* meets —
   * the PIN prompt and the avatar picker — which is why this is a change to the
   * shared shell rather than to those two.
   */
  modal: {
    overlay:
      "fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end justify-center rail:items-center rail:p-4 animate-fade-in",
    /* The same placement with nothing drawn behind the sheet, for a light
       suggestion the page should stay visible behind. The sheet's own shadow
       is what separates it. */
    overlayClear:
      "fixed inset-0 z-50 flex items-end justify-center rail:items-center rail:p-4 animate-fade-in",
    content:
      "bg-surface border border-line shadow-2xl shadow-slate-900/25 dark:shadow-black/60 w-full flex flex-col overflow-hidden max-h-[92dvh] rounded-t-[1.75rem] pb-[env(safe-area-inset-bottom)] animate-[koda-sheet-in_240ms_cubic-bezier(0.32,0.72,0,1)] rail:max-h-[85vh] rail:rounded-2xl rail:pb-0 rail:animate-scale-up",
    /* The grabber. It does nothing — there is no drag-to-dismiss — but it is
       the one mark that tells a thumb this panel belongs to the bottom edge. */
    grabber: "rail:hidden mx-auto mt-2.5 -mb-1 h-1 w-9 rounded-full bg-line shrink-0",
    /* `gap-3` + `min-w-0` so a long title wraps against the close button rather
       than under it, and `text-balance` so it splits into even lines instead of
       leaving one word stranded. */
    header:
      "px-5 py-3.5 rail:px-6 rail:py-4 border-b border-line flex items-center justify-between gap-3 shrink-0",
    headerTitle: "min-w-0 text-balance",
    /* The same header without the rule under it, for a `tone="plain"` dialog
       that is one white sheet from the title to the buttons. */
    headerPlain:
      "px-5 pt-3.5 pb-1 rail:px-6 rail:pt-4 flex items-center justify-between gap-3 shrink-0",
    /* A real target, not a 12px glyph: on a phone this is the way out. */
    close:
      "shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-muted hover:text-ink hover:bg-surface-muted transition cursor-pointer [&>svg]:w-5 [&>svg]:h-5",
    body: "px-5 py-4 rail:p-6 overflow-y-auto overscroll-contain",
    footer:
      "px-5 py-4 rail:px-6 bg-surface-muted border-t border-line flex items-center justify-end gap-3 shrink-0",
    /* Buttons on the sheet itself: no band, no rule. The dialog carries one
       fill, so nothing in it reads as a second, colder panel. */
    footerPlain:
      "px-5 pb-5 pt-2 rail:px-6 rail:pb-6 flex items-center justify-end gap-3 shrink-0",
  },


  /* KPI stat tiles. The icon carries identity; the value and label stay on ink
     tokens so the number never wears the accent hue. */
  statTile: {
    grid: "grid grid-cols-2 sm:grid-cols-4 gap-3",

    tile: (variant: SurfaceVariant = "default", className: string = "") => {
      const base = "rounded-2xl p-3 sm:p-4 flex items-center gap-3 transition";
      const variants = {
        default:
          "bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 cursor-default",
        glass:
          "bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-slate-200/60 dark:border-slate-800/80 cursor-default",
        bordered: "bg-transparent border-2 border-slate-300 dark:border-slate-700 cursor-default",
        interactive:
          "bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 cursor-pointer",
      };
      return `${base} ${variants[variant]} ${className}`;
    },
    well: "w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5 sm:[&>svg]:w-6 sm:[&>svg]:h-6",
    value:
      "text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums",
    label:
      "text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wide",

    tone: (tone: StatTone = "primary") =>
      ({
        primary: "text-indigo-600 dark:text-indigo-400",
        streak: "text-rose-500 dark:text-rose-400",
        success: "text-emerald-600 dark:text-emerald-400",
        danger: "text-rose-600 dark:text-rose-400",
      })[tone],
  },

  /* A one-sentence message above the content it is about — "It's been 10 days",
     "A new skill is out". A plain surface card: the hue lives on the icon only,
     the same rule as `statTile`, so a banner never outshouts the cards below
     it. Colour by meaning, from THEME.md: indigo primary, orange streak. */
  /* The one colour every "carry on" banner wears — the skill catalog's and
     Trace's — so the big card at the top of a page reads as Koda, not as
     whichever subject or collection happens to be in it. */
  heroGradient:
    "bg-gradient-to-br from-purple-400 via-purple-500 to-violet-700 dark:from-purple-700 dark:via-purple-800 dark:to-violet-950",

  /* A learner subject's own colour — its Learn tile, its strength chip.
     Five tones only (the lesson icon tones, never amber): a soft tint with a
     hairline edge, so a wall of tiles reads as friendly rather than loud, and
     the art on it stays the brightest thing. Whole strings, one per tone, so
     Tailwind sees every class. */
  subject: {
    tile: (tone: SubjectTint = "indigo") =>
      ({
        cyan: "bg-cyan-50 border-cyan-100 text-cyan-800 dark:bg-cyan-500/10 dark:border-cyan-500/20 dark:text-cyan-200",
        indigo: "bg-indigo-50 border-indigo-100 text-indigo-800 dark:bg-indigo-500/10 dark:border-indigo-500/20 dark:text-indigo-200",
        purple: "bg-purple-50 border-purple-100 text-purple-800 dark:bg-purple-500/10 dark:border-purple-500/20 dark:text-purple-200",
        pink: "bg-pink-50 border-pink-100 text-pink-800 dark:bg-pink-500/10 dark:border-pink-500/20 dark:text-pink-200",
        emerald: "bg-emerald-50 border-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-200",
      })[tone],
    /* The small square an icon sits in, on a white card. */
    well: (tone: SubjectTint = "indigo") =>
      ({
        cyan: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300",
        indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
        purple: "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300",
        pink: "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300",
        emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
      })[tone],
  },

  banner: {
    card: "relative rounded-2xl border-2 border-line bg-surface p-4 transition-all duration-300 motion-reduce:transition-none",
    /* The same card with the tone at its edge and under its icon, for a moment
       rather than a notice — the goal-met card is the one that earns it.
       A whole string rather than colours added on top of `card`: two
       background utilities on one element is a coin toss, not a design. */
    cardTinted: (tone: "primary" | "streak" | "success" | "danger" = "primary") =>
      "relative rounded-2xl border-2 p-4 transition-all duration-300 motion-reduce:transition-none " +
      ({
        primary: "border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10",
        streak: "border-orange-200 dark:border-orange-500/30 bg-orange-50/70 dark:bg-orange-500/10",
        success: "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10",
        danger: "border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10",
      })[tone],
    enter: "animate-[fade-in_300ms_ease-out] motion-reduce:animate-none",
    leave: "translate-y-1 opacity-0",
    row: "flex flex-wrap items-center gap-3",
    /* Room for the close button, so a long sentence wraps before it. */
    rowDismissable: "pr-8",
    well: "w-10 h-10 rounded-xl bg-surface-muted flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5",
    wellTinted: (tone: "primary" | "streak" | "success" | "danger" = "primary") =>
      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5 " +
      ({
        primary: "bg-indigo-100 dark:bg-indigo-500/20",
        streak: "bg-orange-100 dark:bg-orange-500/20",
        success: "bg-emerald-100 dark:bg-emerald-500/20",
        danger: "bg-rose-100 dark:bg-rose-500/20",
      })[tone],
    text: "min-w-0 flex-1 basis-48",
    title: "text-sm font-black text-ink leading-snug",
    message: "mt-0.5 text-sm text-body",
    /* With no title, the message is the headline. */
    messageAlone: "text-sm font-bold text-ink leading-snug",
    close:
      "absolute right-2 top-2 w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-surface-muted transition cursor-pointer [&>svg]:w-4 [&>svg]:h-4",

    tone: (tone: "primary" | "streak" | "success" | "danger" = "primary") =>
      ({
        primary: "text-indigo-600 dark:text-indigo-400",
        streak: "text-orange-500 dark:text-orange-400",
        success: "text-emerald-600 dark:text-emerald-400",
        danger: "text-rose-600 dark:text-rose-400",
      })[tone],
  },

  sectionHeader: {
    wrap: "flex items-center justify-between gap-4",
    title:
      "text-lg sm:text-xl font-black font-mono text-slate-900 dark:text-white flex items-center gap-2",
    eyebrowIcon:
      "text-indigo-500 dark:text-indigo-400 [&>svg]:w-5 [&>svg]:h-5 sm:[&>svg]:w-6 sm:[&>svg]:h-6",
    subtitle: "text-xs sm:text-sm text-slate-600 dark:text-indigo-200/70 font-medium",
  },

  /* Feedback shown to a learner. Large type and a big single action, because
     the reader is five. Tone carries an icon as well as a colour.

     Five tones, and `nudge` is the one worth explaining. It is not `tryAgain`,
     because nothing was got wrong — the child has not answered yet — and it is
     not `hint`, because they did not ask for help. It reads as Koda speaking
     rather than as a verdict, which is why it carries the app's own violet
     rather than the sky blue that means "that was not right".

     The shadow is on the base, so every tone sits as a raised surface rather
     than a flat box. It matters most on the sticky strip along the bottom,
     where the card needs to read as being *over* the question. */
  kidMessage: {
    wrap: (tone: KidMessageTone = "correct") => {
      const base =
        /* On a small phone the button takes a row of its own, so the words keep the width. */
        "flex flex-wrap sm:flex-nowrap items-start gap-3 p-4 sm:p-5 rounded-2xl border-2 w-full max-w-3xl mx-auto " +
        "shadow-lg shadow-slate-900/5 dark:shadow-black/40";
      return `${base} ${{
        correct: "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800",
        celebrate: "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800",
        tryAgain: "bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-800",
        hint: "bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700",
        nudge: "bg-violet-50 dark:bg-violet-950/40 border-violet-300 dark:border-violet-800",
      }[tone]}`;
    },

    icon: (tone: KidMessageTone = "correct") => {
      const base =
        "shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center [&>svg]:w-6 [&>svg]:h-6";
      return `${base} ${{
        correct: "bg-emerald-600 text-white",
        celebrate: "bg-indigo-600 text-white",
        tryAgain: "bg-sky-600 text-white",
        hint: "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200",
        nudge: "bg-violet-600 text-white",
      }[tone]}`;
    },

    title: "text-lg sm:text-xl font-black text-slate-900 dark:text-white",
    message: "text-sm sm:text-base font-bold text-slate-700 dark:text-slate-200 mt-0.5",

    action: (tone: KidMessageTone = "correct") => {
      const base =
        "shrink-0 self-center w-full sm:w-auto px-5 py-3 min-h-[48px] rounded-2xl font-black font-mono uppercase tracking-wider text-sm text-white border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition-all duration-100 cursor-pointer";
      return `${base} ${{
        correct: "bg-emerald-600 hover:bg-emerald-500 border-emerald-800",
        celebrate: "bg-indigo-600 hover:bg-indigo-500 border-indigo-800",
        tryAgain: "bg-sky-600 hover:bg-sky-500 border-sky-800",
        hint: "bg-slate-600 hover:bg-slate-500 border-slate-800",
        nudge: "bg-violet-600 hover:bg-violet-500 border-violet-800",
      }[tone]}`;
    },
  },

  /*
   * A book's quiz (Understand, Words, Spell): the part steps along the top, the
   * question card, and answer buttons a child wants to press — raised like a
   * key, lifting under the pointer, a right answer bumps green and a wrong one
   * wobbles once and steps back. Colour never alone: each state has a badge.
   */
  quiz: {
    step: (state: QuizStepState) =>
      "flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:gap-2 sm:text-left rounded-2xl border-2 px-1.5 py-1.5 sm:px-3 sm:py-2 transition-colors duration-300 enabled:active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-reduce:transition-none " +
      {
        now: "border-indigo-300 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-950/50",
        done: "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40",
        next: "border-line bg-surface enabled:hover:border-indigo-300 enabled:hover:bg-indigo-50/60 dark:enabled:hover:bg-indigo-950/40",
      }[state],
    stepLabel: "block truncate text-xs sm:text-sm font-extrabold text-ink",
    stepCount: "block text-[11px] font-bold tabular-nums text-muted",
    card: "rounded-3xl border border-line bg-surface p-4 sm:p-6 shadow-sm shadow-slate-900/5",
    eyebrow:
      "flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300",
    question: "mt-2 text-xl sm:text-2xl font-extrabold leading-snug text-ink",
    choice: (state: QuizChoiceState, picture = false) =>
      "relative flex w-full rounded-2xl border-2 border-b-4 font-extrabold transition-[transform,background-color,border-color] duration-150 " +
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-reduce:transition-none " +
      (picture ? "flex-col items-center gap-2 p-2 sm:p-3 " : "min-h-16 items-center gap-3 px-3 py-3 sm:px-4 text-left text-lg ") +
      {
        idle: "cursor-pointer border-line bg-surface text-ink hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/60 active:translate-y-0.5 active:border-b-2 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30",
        right: "ui-bump border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100",
        wrong: "ui-wobble border-rose-200 bg-rose-50/70 text-ink/50 dark:border-rose-900 dark:bg-rose-950/30",
        rest: "border-line bg-surface text-ink opacity-50",
      }[state],
    badge: (state: QuizChoiceState) =>
      "grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black [&>svg]:h-5 [&>svg]:w-5 " +
      {
        idle: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200",
        right: "bg-emerald-500 text-white",
        wrong: "bg-rose-400 text-white",
        rest: "bg-surface-muted text-muted",
      }[state],
    picture: "block h-20 w-full rounded-xl bg-surface-muted p-2 sm:h-28",
    /* The quiz toolbar's helpers (Read again, Hint): one pill shape, an art icon and a word. */
    tool:
      "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface pl-1.5 pr-3.5 text-sm font-bold text-ink shadow-sm " +
      "transition-[background-color,border-color,transform] duration-150 hover:border-indigo-300 hover:bg-indigo-50/60 active:scale-95 " +
      "dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 " +
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-reduce:transition-none",
  },

  /*
   * The answer flash: the verdict on an answer, popped into the middle of the
   * screen so it is seen, not hunted for. Two tones only — right, and try
   * again — and each is a white card with one coloured medallion, so the
   * colour marks the verdict and nothing else on the card competes with it.
   */
  /* The words scroll when they are long; the buttons never do, so the way on is
     always on screen. On a phone held sideways Koda stands beside the words. */
  answerFlash: {
    layer:
      "fixed inset-0 z-40 flex items-center justify-center p-4 " +
      "pb-[calc(1rem+env(safe-area-inset-bottom))] pointer-events-none",
    scrim: "ui-scrim-in absolute inset-0 bg-slate-900/25 dark:bg-black/50",
    card: (tone: AnswerFlashTone) =>
      "ui-flash-in pointer-events-auto relative flex max-h-full w-full max-w-sm flex-col rounded-[28px] border-2 bg-white dark:bg-slate-900 " +
      "px-6 pt-8 pb-6 text-center shadow-2xl shadow-slate-900/20 dark:shadow-black/50 " +
      "[@media(orientation:landscape)_and_(max-height:480px)]:max-w-xl [@media(orientation:landscape)_and_(max-height:480px)]:flex-row [@media(orientation:landscape)_and_(max-height:480px)]:items-center [@media(orientation:landscape)_and_(max-height:480px)]:gap-5 [@media(orientation:landscape)_and_(max-height:480px)]:py-4 " +
      { correct: "border-emerald-200 dark:border-emerald-800", tryAgain: "border-sky-200 dark:border-sky-800" }[tone],
    medallion: (tone: AnswerFlashTone) =>
      "mx-auto flex h-20 w-20 items-center justify-center rounded-full text-white [&>svg]:h-10 [&>svg]:w-10 " +
      {
        correct: "ui-pop-in bg-emerald-500 ring-8 ring-emerald-100 dark:ring-emerald-900/60",
        tryAgain: "ui-shake bg-sky-500 ring-8 ring-sky-100 dark:ring-sky-900/60",
      }[tone],
    side: "flex min-h-0 min-w-0 flex-1 flex-col [@media(orientation:landscape)_and_(max-height:480px)]:max-h-full",
    words: "min-h-0 overflow-y-auto overscroll-contain",
    title: "mt-5 text-2xl sm:text-3xl font-black text-ink [@media(orientation:landscape)_and_(max-height:480px)]:mt-0 [@media(orientation:landscape)_and_(max-height:480px)]:text-2xl",
    message: "mt-1.5 text-base font-semibold text-body",
    action: (tone: AnswerFlashTone) =>
      "mt-6 w-full min-h-[52px] shrink-0 rounded-2xl border-2 border-b-4 px-5 py-3 font-black text-base text-white [@media(orientation:landscape)_and_(max-height:480px)]:mt-3 " +
      "active:border-b-2 active:translate-y-0.5 transition-all duration-100 cursor-pointer " +
      "focus:outline-none focus-visible:ring-4 focus-visible:ring-offset-2 " +
      {
        correct: "bg-emerald-600 hover:bg-emerald-500 border-emerald-800 focus-visible:ring-emerald-300",
        tryAgain: "bg-sky-600 hover:bg-sky-500 border-sky-800 focus-visible:ring-sky-300",
      }[tone],
  },

  /*
   * Koda leaning in: a bubble with a tail on the work it is talking about.
   *
   * Deliberately not a `kidMessage` tone. Every tone that component has is a
   * verdict on an answer — right, not yet, hold on — and this is said while the
   * answer is still open and nothing has been judged. A child should be able to
   * tell the two apart across a room, so they do not share a shape.
   *
   * Indigo, which is Koda's own colour everywhere else in the app, and never
   * amber: this panel is read under a child's finger on a bright screen, and
   * the whole point of it is the sentence being legible.
   */
  guideBubble: {
    compactWrap:
      "relative flex w-full items-start gap-2 rounded-2xl border border-line bg-white px-3 py-2 " +
      "shadow-md shadow-slate-900/10 dark:bg-slate-900 dark:shadow-black/30",
    compactAvatar:
      "grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-600 text-white [&>svg]:h-4 [&>svg]:w-4",
    compactMessage: "break-words text-sm font-bold leading-snug text-ink",
    compactTail: (side: "down" | "up" = "down") =>
      "absolute left-5 h-3 w-3 rotate-45 bg-white " +
      (side === "down" ? "-bottom-1.5 border-b border-r border-line" : "-top-1.5 border-l border-t border-line") +
      " dark:bg-slate-900",
    /*
     * Tighter on a phone, and that is not only taste.
     *
     * This panel appears *above* the thing it is talking about, so every pixel
     * it takes is a pixel of counting scene pushed down — and on a short phone
     * the objects being counted are what goes off the bottom. Padding, avatar
     * and gaps all step up at `sm`, where there is room to breathe.
     */
    wrap:
      "koda-bubble-in relative mx-auto flex w-full max-w-3xl items-start gap-2.5 rounded-3xl " +
      "border-2 border-indigo-300 bg-indigo-50 p-3 shadow-lg shadow-slate-900/5 " +
      "sm:gap-3 sm:rounded-[1.5rem] sm:p-5 " +
      "dark:border-indigo-800 dark:bg-indigo-950/50 dark:shadow-black/40",
    avatar:
      "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white " +
      "sm:h-10 sm:w-10 sm:rounded-2xl [&>svg]:h-5 [&>svg]:w-5 sm:[&>svg]:h-6 sm:[&>svg]:w-6",
    body: "min-w-0 flex-1",
    /* The title and the page count share a line, so the footer below is
       controls only and has a chance of fitting across a 360px screen. */
    titleRow: "flex items-baseline gap-2",
    title:
      "min-w-0 flex-1 truncate text-[11px] font-black uppercase tracking-wider " +
      "text-indigo-700 sm:text-xs dark:text-indigo-300",
    /* The instruction is the hero of the panel: it is the thing the child came
       back to the screen for, and it competes with an illustrated scene.
       `break-words` because a single long word — a name, a number — must wrap
       rather than push the panel wider than the phone. */
    message: "mt-0.5 break-words text-base font-bold text-ink sm:text-lg",
    footer: "mt-2.5 flex flex-wrap items-center gap-2 sm:mt-3",
    /*
     * Quiet, because paging is a side road: the instruction on screen is the
     * help, and Back/Next are for the child who wants the sentence again.
     *
     * Square and wordless on a phone, labelled from `sm` up. Four controls with
     * words on them do not fit across a small screen, and the wrap put "Got it"
     * alone on a second line — which made the way out of the panel look like
     * the next step of it. The word is still on the button for a screen reader;
     * see `UIGuideBubble`.
     */
    page:
      "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-2xl border-2 " +
      "border-indigo-200 bg-surface px-2 py-2 text-sm font-black text-indigo-700 transition " +
      "hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40 " +
      "disabled:hover:bg-surface sm:px-3 " +
      "dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-900/40 [&>svg]:h-4 [&>svg]:w-4",
    count: "text-xs font-black tabular-nums text-indigo-700/80 dark:text-indigo-300/80",
    action:
      "ml-auto min-h-11 shrink-0 rounded-2xl border-2 border-b-4 border-indigo-800 bg-indigo-600 " +
      "px-3 py-2 font-black font-mono text-xs uppercase tracking-wide text-white " +
      "transition-all duration-100 hover:bg-indigo-500 active:translate-y-0.5 active:border-b-2 " +
      "sm:px-4 sm:text-sm sm:tracking-wider",
    /* Decorative, and pointed at the work. A bubble with nothing to point at is
       a banner, and reads as an announcement rather than as somebody talking. */
    tail: (side: "down" | "up" = "down") =>
      "absolute left-8 h-4 w-4 rotate-45 bg-indigo-50 sm:left-10 dark:bg-indigo-950/50 " +
      (side === "down"
        ? "-bottom-[9px] border-b-2 border-r-2 border-indigo-300 dark:border-indigo-800"
        : "-top-[9px] border-l-2 border-t-2 border-indigo-300 dark:border-indigo-800"),
  },

  menu: {
    panel:
      "min-w-[13rem] rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 shadow-lg shadow-slate-900/5 dark:shadow-black/40 p-1.5 z-50",
    label:
      "px-2.5 pt-2 pb-1 text-[11px] font-black font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400",
    separator: "my-1.5 h-px bg-slate-200 dark:bg-slate-700/80",

    item: (isActive: boolean = false, tone: "default" | "danger" = "default") => {
      const base =
        "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-bold font-mono transition cursor-pointer text-left [&>svg]:w-4 [&>svg]:h-4 [&>svg]:shrink-0";
      if (tone === "danger") {
        return `${base} text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40`;
      }
      return isActive
        ? `${base} bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300`
        : `${base} text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800`;
    },
  },

  /* A confirmation. Same sheet-on-a-phone rule as `modal`, and its buttons go
     full width down there — a pair of small buttons huddled bottom-right is a
     mouse's layout. */
  dialog: {
    overlay:
      "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end justify-center rail:items-center rail:p-4 animate-fade-in",
    content:
      "bg-surface border border-line shadow-2xl shadow-slate-900/25 dark:shadow-black/60 w-full rail:max-w-md p-5 rail:p-6 space-y-4 rounded-t-[1.75rem] pb-[calc(1.25rem+env(safe-area-inset-bottom))] rail:rounded-2xl rail:pb-6 animate-[koda-sheet-in_240ms_cubic-bezier(0.32,0.72,0,1)] rail:animate-scale-up",
    actions:
      "flex flex-col-reverse gap-2 pt-2 rail:flex-row rail:items-center rail:justify-end rail:gap-3 [&>button]:w-full rail:[&>button]:w-auto",
  },


  /*
   * The account sheet, and the settings list.
   *
   * Both are lists of rows a finger picks from, so they share a shape: a
   * grouped card with hairline dividers rather than a stack of separate
   * bordered boxes. Nested cards were what made Settings look busy on a phone —
   * two borders and two backgrounds around every switch, before the switch.
   */
  list: {
    /* The heading above a group, outside the card. Small, quiet, and the same
       mark the rail uses for a section, so the app has one way of saying
       "these belong together". */
    groupLabel:
      "text-[11px] font-black uppercase tracking-wider text-muted font-mono px-1 mb-2",
    group:
      "bg-surface border-2 border-line rounded-2xl overflow-hidden divide-y divide-line",
    /* One row. Generous vertical padding: this is a list a child scrolls with a
       thumb, and 44px is the floor, not the target. */
    row: "w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left",
    rowTap:
      "w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer transition hover:bg-surface-muted active:bg-surface-muted",
    rowIcon:
      "w-9 h-9 rounded-xl bg-surface-muted border border-line flex items-center justify-center shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px] text-muted",
    rowTitle: "text-sm font-bold text-ink truncate",
    rowNote: "text-xs text-muted mt-0.5",
    rowDanger: "text-sm font-bold text-rose-600 dark:text-rose-400",

    /* An account to switch to. Deliberately the biggest target in the app: a
       six-year-old picking their own face off a list is the one flow here that
       is *only* ever done by a child, and a 14px menu row is a grown-up's
       control. The face does the identifying; the name confirms it. */
    account: (isActive: boolean = false) =>
      `w-full flex items-center gap-3.5 px-4 py-3 text-left cursor-pointer transition ${
        isActive
          ? "bg-indigo-50 dark:bg-indigo-500/15"
          : "hover:bg-surface-muted active:bg-surface-muted"
      }`,
    accountAvatar: "h-12 w-12 rounded-2xl overflow-hidden shrink-0 border border-line",
    accountName: "text-[15px] font-extrabold text-ink truncate leading-tight",
    accountMeta: "text-xs font-bold text-muted truncate mt-0.5",
    accountActive:
      "shrink-0 text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-300",

    /* Light / dark as two halves of one control, not two menu lines: the
       choice is between them, and a segmented pair says so. */
    segmentRow: "flex gap-2 p-3",
    segment: (isActive: boolean = false) =>
      `flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 text-sm font-bold cursor-pointer transition [&>svg]:w-4 [&>svg]:h-4 ${
        isActive
          ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300"
          : "bg-surface border-line text-body hover:bg-surface-muted"
      }`,
  },

  /*
   * The sidebar rail — the navigation from `rail:` (720px) up.
   *
   * A rail only. It has no drawer and no hamburger, because below `rail:` it is
   * not hidden, it is *absent*: the phone gets the tab bar instead, and the two
   * never share a screen. That is what this block lost when the drawer went —
   * roughly a third of it was the off-canvas machinery for a width that now has
   * a better answer.
   *
   * Light-first with `dark:` overrides, matching the rest of this file. The
   * `dark` variant is driven by the `.dark` class ThemeContext puts on <html>
   * (see the @custom-variant in index.css), not by the OS setting.
   */
  sidebar: {
    aside:
      "hidden rail:flex sticky top-0 z-30 h-screen shrink-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-white dark:bg-slate-900 border-r-2 border-slate-200 dark:border-slate-800/90 text-slate-900 dark:text-slate-100 transition-[width] duration-300 flex-col justify-between p-3.5 sm:p-4",
    widthExpanded: "w-72",
    widthCollapsed: "w-20",
    /* The toolbar's height, and its rule runs edge to edge (out through the
       aside's padding), so on a learner's screen it is level with the toolbar's. */
    brandBar:
      "-mx-3.5 -mt-3.5 mb-3 h-14 px-3.5 sm:-mx-4 sm:-mt-4 sm:px-4 flex items-center justify-between border-b border-line",
    brandIcon:
      "w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0",
    brandTitle:
      "font-mono font-black text-lg text-slate-900 dark:text-white tracking-tight leading-tight",
    brandSubtitle:
      "text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest font-mono",
    /* The fold toggle: a quiet glyph, not a boxed button, so it never weighs
       as much as the logo beside it. */
    iconButton:
      "size-8 shrink-0 flex items-center justify-center rounded-full text-muted hover:text-ink hover:bg-surface-muted transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
    sectionLabel:
      "text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono px-3 mb-2",
    footer: "pt-3 border-t border-line space-y-3",

    navItem: (isActive: boolean = false, isCollapsed: boolean = false, className: string = "") => {
      const base =
        "w-full min-h-11 flex items-center gap-3 px-3 py-1.5 rounded-xl cursor-pointer group";
      const collapsed = isCollapsed ? "justify-center px-2" : "";
      /* Selection reads as a soft wash of the brand hue rather than a solid
         fill, so the rail stays quiet and the label keeps its contrast. */
      const state = isActive
        ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold border-2 border-indigo-200 dark:border-indigo-500/40"
        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70";
      return `${base} ${collapsed} ${state} ${className}`;
    },

    /* Sizes whatever icon element the caller passes, so Lucide's 24px default
       does not leak through the wrapper. */
    navIcon: (isActive: boolean = false) =>
      `inline-flex h-8 w-8 shrink-0 items-center justify-center [&>svg]:w-5 [&>svg]:h-5 ${
        isActive
          ? "text-indigo-600 dark:text-indigo-400"
          : "text-slate-400 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white"
      }`,

    /* Khmer one size up: at 14px the subscripts and vowel signs stacked on
       each consonant blur together, and they are what make the word readable. */
    navLabel: (isActive: boolean = false) =>
      `text-sm [&:lang(km)]:text-base font-sans ${MENU_NAME} ${
        isActive
          ? "font-extrabold text-indigo-700 dark:text-indigo-300"
          : "font-bold text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white"
      }`,

    navBadge:
      "text-[11px] font-mono px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-2 border-slate-200 dark:border-slate-700 font-black uppercase",

    /* Quick tools sitting above the account row. They are actions, not
       destinations, so they are deliberately not `navItem` — the rail's
       selected-page styling would claim a page that was never opened. */
    toolRow: (isCollapsed: boolean = false) =>
      `flex gap-2 ${isCollapsed ? "flex-col" : ""}`,
    toolSecondary: (isCollapsed: boolean = false) =>
      `flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-white dark:bg-slate-800/80 border-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${
        isCollapsed ? "px-2" : ""
      }`,
    toolIcon: "shrink-0 [&>svg]:w-4 [&>svg]:h-4",
    toolLabel: "text-xs font-mono font-black tracking-tight",

    profileRow:
      "w-full flex items-center gap-2.5 p-2 rounded-2xl bg-white dark:bg-slate-800/80 border-2 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer text-left",
    profileChevron: "ml-auto shrink-0 text-slate-400 dark:text-slate-500 transition",
    profileName:
      "text-sm font-extrabold font-mono text-slate-900 dark:text-white leading-tight truncate",
    profileRole:
      "text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate",
  },

  /*
   * The app shell: one toolbar at the top, one tab bar at the bottom, and the
   * sheet the overflow tab opens.
   *
   * Light-first with `dark:` overrides, matching the rest of this file. The
   * `dark` variant is driven by the `.dark` class ThemeContext puts on <html>
   * (see the @custom-variant in index.css), not by the OS setting.
   *
   * This replaced a sidebar. Worth saying why, because the sidebar was the
   * cheaper thing to keep: Koda is played by a five-year-old holding a phone,
   * and a rail that is a drawer under `lg` means every destination on that
   * phone costs a tap on a hamburger before it costs a tap on the thing they
   * wanted. A tab bar is the same destinations, permanently visible, inside
   * the thumb's reach. The desktop follows the phone rather than the other way
   * round so that a child moving between the family tablet and the family
   * laptop is not learning the app twice.
   */
  appShell: {
    /* The whole shell is a column: toolbar, page, tab bar. The page is what
       scrolls, so the two bars never move. */
    root: "min-h-[100dvh] flex flex-col rail:flex-row bg-canvas text-body font-sans transition-colors duration-200 selection:bg-indigo-600 selection:text-white",
    /* The page column beside the rail. `min-w-0` so a wide table inside a page
       scrolls itself instead of pushing the rail off the screen. */
    column: "flex-1 min-w-0 flex flex-col bg-surface",

    /* --- Toolbar ------------------------------------------------------- */

    /* Sticky rather than fixed: it participates in the column, so nothing has
       to be padded to clear it. Translucent, because a page scrolling under
       frosted glass is what tells a thumb the page moved. */
    bar: "rail:hidden sticky top-0 z-40 shrink-0 bg-surface/85 backdrop-blur-xl supports-[backdrop-filter]:bg-surface/70 pt-[env(safe-area-inset-top)]",
    /* The hairline only exists once there is something above it to separate.
       At rest the toolbar and the page read as one surface. */
    barEdge: (isScrolled: boolean = false) =>
      `h-14 px-4 flex items-center gap-2 border-b transition-colors duration-200 ${
        isScrolled ? "border-line" : "border-transparent"
      }`,
    /* No max-width: the toolbar only exists below `rail:`, where the page is
       narrower than any cap it could carry. It centred against `max-w-5xl`
       while the bar was still drawn on a desktop. */
    barInner: "w-full flex items-center gap-2",
    brandMark: "w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-sm shadow-indigo-600/30",
    /* The destination, not the product name — a toolbar that says "KODA" on
       every screen has spent its most legible line saying nothing. */
    barTitle: "font-black text-[17px] tracking-tight text-ink truncate leading-none",
    barSubtitle: "text-[11px] font-bold text-muted truncate leading-none mt-1",

    /* A live figure — streak, coins. Deliberately not `badge()`: these are read at
       a glance from across a room, so the number carries the weight and the
       tabular numerals stop it jittering as it counts up. */
    chip: (tone: "streak" | "coins") =>
      `inline-flex items-center gap-1.5 h-8 pl-2 pr-2.5 rounded-full text-[13px] font-black tabular-nums border ${
        tone === "streak"
          ? "bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-300 border-orange-200 dark:border-orange-500/25"
          : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/25"
      }`,
    chipIcon: "shrink-0 [&>svg]:w-4 [&>svg]:h-4",

    /* Round, so it reads as a portrait rather than a button with a face in it. */
    avatarButton:
      "shrink-0 w-9 h-9 rounded-full overflow-hidden border-2 border-line hover:border-indigo-400 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",

    iconButton:
      "shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-muted hover:text-ink hover:bg-surface-muted transition cursor-pointer [&>svg]:w-5 [&>svg]:h-5",

    /* --- Tab bar ------------------------------------------------------- */

    /* Fixed, so it survives a page that scrolls its own inner region, and
       `z-40` so it sits under every dialog. Edge to edge on a phone — that is
       where the thumb expects the OS to hand the bar over — and a floating
       dock from `sm` up, because a 1440px-wide strip of five icons is not a
       navigation bar, it is a horizon. Same tabs, same order, same code. */
    tabBarWrap: "rail:hidden fixed inset-x-0 bottom-0 z-40 pointer-events-none",
    /* The home indicator's inset is padding *inside* the bar, not a gap under
       it. On the wrapper it was an unpainted strip the page scrolled through,
       so a phone with gesture navigation showed a finger-thick band of moving
       content below the tabs — the bar looked like it was floating over a hole.
       Opaque, too: `bg-surface/75` under a blur let whatever card happened to be
       passing tint the tabs, and a navigation bar that changes colour as you
       scroll reads as a rendering fault rather than as depth. `bg-surface` is
       the colour `column` paints the page, so the bar is the page's own ground
       rather than a second surface laid on top of it.

       All four insets are paid here for the same reason: `fixed` positions
       against the viewport, so the body's side padding never reached this bar
       either. It only shows on a phone narrow enough to keep the tabs in
       landscape, but that is exactly where the notch is on the side. */
    tabBar:
      "pointer-events-auto flex items-stretch gap-1 bg-surface border-t border-line pl-[calc(0.375rem+env(safe-area-inset-left))] pr-[calc(0.375rem+env(safe-area-inset-right))] pt-1.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))]",

    /* Each tab owns an equal share of the bar so the targets stay predictable
       under a thumb that is not looking. */
    tabItem:
      "group flex-1 min-w-0 flex flex-col items-center justify-center gap-1 rounded-2xl py-1 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
    /* Selection is colour alone — no pill behind the icon. The label's weight
       carries it for anyone the colour does not reach: `font-black` against
       `font-bold` is a difference you can see in a sunlit window. */
    tabIcon: (isActive: boolean = false) =>
      `relative flex items-center justify-center h-8 transition-colors duration-200 [&>svg]:w-[22px] [&>svg]:h-[22px] group-active:scale-90 ${
        isActive
          ? "text-indigo-600 dark:text-indigo-300"
          : "text-muted group-hover:text-ink"
      }`,
    tabLabel: (isActive: boolean = false) =>
      `text-[10.5px] leading-none ${MENU_NAME} truncate max-w-full transition-colors ${
        isActive ? "font-black text-indigo-600 dark:text-indigo-300" : "font-bold text-muted"
      }`,
    /* A count that has to be seen without being read. */
    tabDot:
      "absolute top-0.5 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-surface",

    /* --- Destination tile ---------------------------------------------- */

    /* A big square target, because this is where a hand that missed the tab
       bar comes looking. */
    navTile: (isActive: boolean = false) =>
      `flex flex-col items-center justify-center gap-2 rounded-2xl p-3 min-h-[5.25rem] border-2 transition cursor-pointer text-center ${
        isActive
          ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/40"
          : "bg-surface border-line hover:border-indigo-300 hover:bg-surface-muted"
      }`,
    navTileIcon: (isActive: boolean = false) =>
      `[&>svg]:w-6 [&>svg]:h-6 ${
        isActive ? "text-indigo-600 dark:text-indigo-300" : "text-muted"
      }`,
    navTileLabel: (isActive: boolean = false) =>
      `text-[11.5px] font-extrabold leading-tight ${MENU_NAME} ${
        isActive ? "text-indigo-700 dark:text-indigo-300" : "text-ink"
      }`,

    /* --- Page ---------------------------------------------------------- */

    /*
     * One column, centred, and the only place a page's gutter is decided.
     *
     * Eleven pages used to add `spacing.page` of their own on top of this, so a
     * 390px phone spent 64px of its width on gutters and the distance from the
     * toolbar to the content differed by page. They stopped; this stayed.
     *
     * `max-w-6xl` rather than `5xl` so it never silently narrows a page that
     * asked for its own wider measure — Roles wants `6xl` for its table. A page
     * may still choose something *narrower*, and most do.
     */
    /* Beside the rail the gutter is 20px, the same as the gap between cards,
       and the column starts at the rail rather than centring away from it. */
    page: (hasTabBar: boolean = true) =>
      `flex-1 w-full max-w-6xl mx-auto rail:mx-0 p-4 rail:p-5 ${
        /* Clearance for the tab bar *and* for Ask Koda floating above it, so
           the last row of a page is never parked under a button that cannot be
           moved. Only owed on a phone; the rail has neither. */
        hasTabBar ? "pb-[calc(9.5rem+env(safe-area-inset-bottom))] rail:pb-5" : "pb-6"
      }`,
    /*
     * Full-bleed, and a column.
     *
     * Only a lesson uses this (`contained={!inLesson}`), and a lesson's own
     * root is `flex-1` — which does nothing inside a block, so the round's
     * column stopped at its content and left a gap under it. Anything the round
     * sticks to its bottom then sat wherever the content happened to end rather
     * than along the bottom of the screen, which is the whole point of a strip.
     */
    pageBleed: "flex-1 w-full flex flex-col",

    /* Floating things — Ask Koda — clear the dock rather than landing on it. */
    aboveTabBar: "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] rail:bottom-6",
  },
};
