import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FurnitureShopPanel, type ShopPiece } from "./FurnitureShopPanel";

const piece = (id: string, set: string, price: number, owned = false): ShopPiece => ({ id, set, label: id, picture: () => null, price, owned });
const pieces = [piece("bed-khmer", "khmer", 400), piece("plant-khmer", "khmer", 150, true), piece("bed-space", "space", 400)];
const sets = [{ id: "khmer", label: "Khmer house" }, { id: "space", label: "Space" }];

describe("the furniture shop in a room", () => {
  it("shows a set at a time, and opens on the set the child looked at last", () => {
    const onSet = vi.fn();
    render(<FurnitureShopPanel pieces={pieces} sets={sets} startSet="space" onSet={onSet} balance={0} onTry={vi.fn()} onBuy={vi.fn()} onPlace={vi.fn()} />);
    expect(screen.getByText("bed-space")).toBeTruthy();
    expect(screen.queryByText("bed-khmer")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Khmer house" }));
    expect(onSet).toHaveBeenCalledWith("khmer");
  });

  it("tries, buys (saying why not when refused), and places a piece the child owns", async () => {
    const onTry = vi.fn();
    const onBuy = vi.fn().mockResolvedValue("You're offline.");
    const onPlace = vi.fn();
    render(<FurnitureShopPanel pieces={pieces} sets={sets} balance={500} onTry={onTry} onBuy={onBuy} onPlace={onPlace} />);
    fireEvent.click(screen.getByText("bed-khmer"));
    fireEvent.click(screen.getByText("Try it in my room"));
    expect(onTry).toHaveBeenCalledWith("bed-khmer");
    fireEvent.click(screen.getByText(/^Buy for/));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("You're offline."));
    fireEvent.click(screen.getByText("Back to the shop"));
    fireEvent.click(screen.getByText("plant-khmer"));
    fireEvent.click(screen.getByText("Put it in my room"));
    expect(onPlace).toHaveBeenCalledWith("plant-khmer");
  });

  it("cannot buy when short of coins", () => {
    render(<FurnitureShopPanel pieces={pieces} sets={sets} balance={100} onTry={vi.fn()} onBuy={vi.fn()} onPlace={vi.fn()} />);
    fireEvent.click(screen.getByText("bed-khmer"));
    expect((screen.getByText(/^Buy for/).closest("button") as HTMLButtonElement).disabled).toBe(true);
  });
});
