import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { BuildBoard, DrawBoard, MakeBoard, PaintBoard, SceneBoard, TraceBoard, type ArtBoardProps } from "../../kit/early/art";
import { buildQuestion, drawQuestion, makeQuestion, paintQuestion, sceneQuestion, traceQuestion, type ArtSetup } from "../internal/questions";
import { setupFrom, type ArtParams } from "../internal/setup";
import { tArt } from "../internal/i18n";
import { words as text } from "../internal/say";

/** A shared art board, with this skill's questions and words. */
function boardFor<Q>(Board: React.FC<ArtBoardProps<Q>>, make: (setup: ArtSetup, index: number, pace?: Pace) => Q, title: string, yes: string): React.FC<ActivityProps<ArtParams>> {
  return function ArtActivity({ params, level, koda, onComplete, lesson }) {
    const { setup, ...round } = setupFrom(params, lesson);
    const build = useCallback((index: number, pace?: Pace) => make(setup, index, pace), [params]); // eslint-disable-line react-hooks/exhaustive-deps
    const praise = setup.mode === "free" ? "made" : yes;
    return <Board {...round} koda={koda} level={level} lesson={lesson} onComplete={onComplete} build={build} text={text} t={tArt} title={tArt(title)} yes={tArt(praise)} />;
  };
}

export const TraceLine = boardFor(TraceBoard, traceQuestion, "trace.title", "trace.yes");
export const BuildPicture = boardFor(BuildBoard, buildQuestion, "build.title", "build.yes");
export const PaintPicture = boardFor(PaintBoard, paintQuestion, "paint.title", "paint.yes");
export const MakeIt = boardFor(MakeBoard, makeQuestion, "make.title", "made");
export const StickerScene = boardFor(SceneBoard, sceneQuestion, "scene.title", "made");
export const FreeDraw = boardFor(DrawBoard, drawQuestion, "draw.title", "made");
