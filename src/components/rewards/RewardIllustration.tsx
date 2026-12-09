import cartoon from "./art/cartoon.svg";
import story from "./art/bedtime-story.svg";
import movie from "./art/movie.svg";
import icecream from "./art/ice-cream.svg";
import gift from "./art/gift.svg";

// Reward IDs stay the same across languages and in saved reward wins.
const artwork = new Map([
  ["cartoon", cartoon],
  ["story", story],
  ["movie", movie],
  ["icecream", icecream],
]);

export function RewardIllustration({ rewardId, className = "" }: { rewardId?: string; className?: string }) {
  return <img src={(rewardId && artwork.get(rewardId)) || gift} alt="" className={`block shrink-0 ${className}`} />;
}
