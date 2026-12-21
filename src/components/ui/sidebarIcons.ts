import {
  CalendarDays,
  Award,
  Baby,
  Bell,
  BookOpen,
  Brain,
  CircleHelp,
  Flame,
  Gamepad2,
  Home,
  Key,
  Languages,
  ListOrdered,
  Mic,
  PenTool,
  Pencil,
  Settings,
  Shapes,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  Users,
  Zap,
  BarChart3,
  Target,
  Trash2,
  type LucideIcon,
} from "lucide-react";

/**
 * Name -> icon map for JSON-driven config.
 *
 * JSON cannot carry a component, so config files reference an icon by string
 * and this registry resolves it. Icons are imported explicitly rather than via
 * `import * as` so the bundler can still drop the ~1500 lucide icons we do not
 * use. Adding a new icon to a config means adding one line here.
 */
export const sidebarIcons = {
  award: Award,
  baby: Baby,
  book: BookOpen,
  bell: Bell,
  brain: Brain,
  chart: BarChart3,
  flame: Flame,
  game: Gamepad2,
  home: Home,
  key: Key,
  languages: Languages,
  list: ListOrdered,
  calendar: CalendarDays,
  mic: Mic,
  pen: PenTool,
  pencil: Pencil,
  settings: Settings,
  shapes: Shapes,
  sliders: SlidersHorizontal,
  shield: ShieldCheck,
  shop: ShoppingBag,
  sparkles: Sparkles,
  star: Star,
  target: Target,
  trash: Trash2,
  leaderboard: Trophy,
  trophy: Trophy,
  user: UserRound,
  users: Users,
  zap: Zap,
} satisfies Record<string, LucideIcon>;

export type SidebarIconName = keyof typeof sidebarIcons;

/**
 * Falls back to a visible placeholder rather than throwing or rendering nothing —
 * a typo in config should be obvious in the UI, not crash the shell.
 */
export const resolveSidebarIcon = (name?: string): LucideIcon =>
  (name && sidebarIcons[name as SidebarIconName]) || CircleHelp;
