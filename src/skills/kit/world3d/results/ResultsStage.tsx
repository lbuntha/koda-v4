import React, { useMemo } from "react";
import type { RoundResultsView } from "../../chrome/RoundCompleteModal";
import { supportsWebGL } from "../supportsWebGL";
import { World3D } from "../World3D";
import { buildResultsPlace } from "./resultsPlace";

/**
 * The top of the results card in 3D, for a SkillRound `resultsScene`. Any skill
 * may use it, 3D place or not. Without WebGL it is the standard picture.
 */
export const ResultsStage: React.FC<{ results: RoundResultsView }> = ({ results }) => {
  const { stars, celebrating, banner, flat } = results;
  const build = useMemo(() => buildResultsPlace({ stars, celebrating, banner }), [stars, celebrating, banner]);
  if (!supportsWebGL()) return <>{flat}</>;
  return (
    <div className="h-[clamp(10rem,27dvh,15rem)] w-full overflow-hidden rounded-2xl bg-gradient-to-b from-sky-200 to-emerald-200">
      <World3D build={build} label={banner} fallback={<div className="h-full overflow-hidden bg-surface">{flat}</div>} loading={<div className="h-full w-full" />} />
    </div>
  );
};
