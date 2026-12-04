import type { RoundQuestion } from "../../kit";
import { buildBoard, hintGroup, type Board, type BoardSpec, type Tile } from "./board";
import { tx } from "./i18n";
import { seededRandom } from "./rng";
import type { Region } from "./values";

/**
 * One board is one question. A lesson's `question` is a board spec; practice
 * adds a `mix` of specs, cycled board by board.
 */
export interface TileSetup extends BoardSpec {
  questionsPerRound?: number;
  practice?: boolean;
  mix?: BoardSpec[];
  /** Fixes the first play's boards (tests, previews). Replays always get new ones. */
  seed?: string;
}

export interface TileQuestion extends RoundQuestion {
  board: Board;
}

export const specAt = (setup: TileSetup, index: number): BoardSpec => {
  const { mix, ...base } = setup;
  if (!mix?.length) return base;
  return { ...base, ...mix[(index - 1) % mix.length] };
};

export function promptFor(kind: Board["kind"], practising = false): string {
  return practising ? tx("prompt.practice") : tx(`prompt.${kind}`);
}

export function buildQuestion(setup: TileSetup, index: number, seed: string, region: Region = "INTL"): TileQuestion {
  const spec = specAt(setup, index);
  const board = buildBoard(spec, seededRandom(`${seed}#${index}`), region);
  return {
    id: `tile-match-${seed}-${index}`,
    taskKind: `tile_match_${board.kind}`,
    prompt: promptFor(board.kind, Boolean(setup.practice)),
    // What "right" means for a board: every tile cleared, in this many groups.
    expected: `clear ${board.tiles.length} tiles in ${board.groups.length} groups`,
    itemCount: board.tiles.length,
    board,
  };
}

/* ---------- words about a board ---------- */

/** What the equation flash says when a group clears. */
export function flashText(board: Board, cleared: Tile[]): string {
  const g = board.groups[cleared[0].group];
  const list = cleared.map((t) => t.face.text);
  if (board.kind === "picture") return "";
  if (board.kind === "property") return tx("flash.property", { list: list.join(", "), rule: g.value });
  if (board.kind === "pair") return tx("flash.pair", { list: g.value });
  // Leave out a face that only repeats the value (7 = 7 says nothing).
  const shown = list.filter((text) => text !== g.value);
  return tx("flash.equal", { list: shown.join(" = "), value: g.value });
}

/**
 * The hint ladder for the board as it is now. Rung 1 says what to look for,
 * rung 2 starts from what is in the tray, rung 3 names a whole group to take
 * (and the board lights it up).
 */
export function tileHints(board: Board, alive: ReadonlySet<number>, tray: Tile[]): string[] {
  const look = board.kind === "picture" ? tx("hint.lookPicture") : board.kind === "pair" ? tx("hint.lookPair") : board.kind === "property" ? tx("hint.lookProperty") : tx("hint.look");
  let context: string;
  const first = tray[0];
  if (!first) context = tx("hint.trayEmpty");
  else if (board.kind === "picture") context = tx("hint.trayPicture");
  else if (board.kind === "pair") context = tx("hint.trayPair", { face: first.face.text });
  else if (board.kind === "property") context = tx("hint.trayProperty", { face: first.face.text, rule: board.groups[first.group].value });
  else context = tx("hint.tray", { face: first.face.text, value: board.groups[first.group].value });
  const ids = hintGroup(board, alive, tray);
  const faces = (ids ?? []).map((id) => board.tiles[id].face.text);
  const worked = !ids
    ? tx("hint.stuck")
    : board.kind === "picture"
      ? tx("hint.workedPicture")
      : ids.length === 1 ? tx("hint.workedOne", { face: faces[0] }) : tx("hint.worked", { list: faces.join(", ") });
  return [look, context, worked];
}
