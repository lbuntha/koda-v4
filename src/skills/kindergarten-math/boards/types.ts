import type React from "react";
import type { Art, SceneArt } from "../internal/draft";

/** The picture above the choices. `answer` arrives once it is found, so the picture can show why. */
export type Scene = React.FC<{ art: SceneArt; answer?: Art }>;
export const valueOf = (answer: Art | undefined, unknown = "?") => (answer?.kind === "label" ? answer.value : unknown);
