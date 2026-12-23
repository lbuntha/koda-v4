import { TryOnRoom } from "../../components/shop/TryOnRoom";

/** Return to the room or play mat without changing the app's active page. */
export function WardrobePanel({ learner, onClose, onShop }: {
  learner: string;
  onClose(): void;
  onShop(): void;
}) {
  return <TryOnRoom learner={learner} start="mine" onClose={onClose} onShop={onShop} />;
}
