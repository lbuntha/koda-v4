import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("../../../world/home/PieceThumb", () => ({ PieceThumb: ({ id }: { id: string }) => <span data-testid={`thumb-${id}`} /> }));

import { ShopAPI } from "../../../lib/shop";
import { RoomStudio } from "./RoomStudio";

const furniture = () => ShopAPI.current().items.filter((it) => it.kind === "furniture");

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
});

describe("Room Studio", () => {
  it("lists one set at a time, with a picture per piece", () => {
    render(<RoomStudio />);
    const khmer = furniture().filter((it) => it.value?.endsWith(":khmer"));
    expect(screen.getAllByTestId(/^admin-room-room-/).length).toBe(khmer.length);
    expect(screen.getByTestId("thumb-bed:khmer")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Space/ }));
    expect(screen.getByTestId("thumb-bed:space")).toBeTruthy();
    expect(screen.queryByTestId("thumb-bed:khmer")).toBeNull();
  });

  it("changes one piece's price", () => {
    render(<RoomStudio />);
    const box = within(screen.getByTestId("admin-room-room-bed-khmer")).getByRole("spinbutton");
    fireEvent.change(box, { target: { value: "7" } });
    fireEvent.blur(box);
    expect(ShopAPI.current().items.find((it) => it.id === "room-bed-khmer")?.price).toBe(7);
  });

  it("prices the whole set at once, leaving the other set alone", () => {
    render(<RoomStudio />);
    const before = Object.fromEntries(furniture().map((it) => [it.id, it.price]));
    fireEvent.change(screen.getByTestId("admin-room-bulk-price"), { target: { value: "1" } });
    fireEvent.click(screen.getByTestId("admin-room-bulk-apply"));
    for (const it of furniture()) {
      expect(it.price).toBe(it.value?.endsWith(":khmer") ? 1 : before[it.id]);
    }
  });

  it("takes a piece off sale", () => {
    render(<RoomStudio />);
    fireEvent.click(within(screen.getByTestId("admin-room-room-desk-khmer")).getByRole("switch"));
    expect(ShopAPI.current().items.find((it) => it.id === "room-desk-khmer")?.hidden).toBe(true);
  });
});
