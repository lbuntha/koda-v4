/**
 * Every page the shell can put on screen.
 *
 * Its own module because both shells and `App` name it, and a union duplicated
 * in three files is a union that will disagree with itself the first time a
 * page is added.
 */
export type TabId =
  | "home"
  | "game"
  // Learn: Lessons, Books (Koda Library) and Write & Draw (Koda Trace), one tab.
  // Where library books are written and published. content:write, like Art.
  | "library-studio"
  // Where Rebus Rush puzzles are reviewed, written and published. content:write, like Art.
  | "rebus-studio"
  // Where the daily Word Guess words are added, reviewed and scheduled. content:write, like Rebus Studio.
  | "puzzle-studio"
  // Where the Khmer Path's reading content is checked and published. content:write; the owner publishes.
  | "khmer-path-studio"
  // Where trace items are made: strokes, steps, tests. content:write, like Library Studio.
  | "trace-studio"
  // Where a skill's voice in another language is made, re-recorded and approved. content:write.
  | "voice-studio"
  | "profile"
  // A learner's badges and collectibles, drawn from the Art library.
  | "collections"
  // The coin shop: buy with coins, wear what you own. Opened from the coins sheet.
  | "shop"
  // Koda's Home: the 3D room (wardrobe, characters, play, focus, shelf). Learners only.
  | "koda-home"
  /** Koda City: the city outside Koda's house (Koda World). */
  | "koda-city"
  /** The Reading Room: read or rest with Koda. Entered from the City Library or Koda's desk (Koda World). */
  | "reading-room"
  /** Koda's mall: the coin shop to walk around in 3D (Koda World). */
  | "shop-room"
  // The owner's page for the shop: collections, single items, pictures. system:write, like Admin.
  | "shop-studio"
  // SC10-05: Koda City holidays and events, by country. system:write, like Admin.
  | "city-events"
  | "city-studio"
  // SC14: the songs children hear while they learn, and where each mood plays.
  | "music-studio"
  // Play together, the weekly board and the same-age feed, in one place.
  | "friends"
  // A learner's own record, day by day (the learning journal). Laptop rail only.
  | "activities"
  | "leaderboard"
  | "skills"
  | "assets"
  | "users"
  | "roles"
  | "children"
  | "devices"
  | "menu"
  | "koda"
  | "admin"
  // Permanent deletes of accounts, XP and studio content. user:manage + system:write.
  | "cleanup"
  | "scoring"
  | "subjects"
  // Wording corrections per language. content:write, like Art.
  | "translations"
  | "badges"
  | "billing"
  | "family-billing"
  | "keys"
  // An Admin tab rather than a sidebar row, like the four above it: named
  // here because the shell has to be able to *put it on screen*, which is not
  // the same question as whether the sidebar draws a row for it.
  | "notifications"
  | "notification-settings"
  | "system"
  | "settings";
