import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("../../../lib/artImagesApi", () => ({ bulkArtImages: vi.fn(async () => 1), saveArtImage: vi.fn() }));
vi.mock("../../../lib/svgAssetsApi", () => ({ listSvgAssets: vi.fn(async () => []), moveSvgAsset: vi.fn(async () => undefined), saveSvgAsset: vi.fn() }));

import { ShopAPI } from "../../../lib/shop";
import { ArtImageStore } from "../../../lib/artImageStore";
import { bulkArtImages } from "../../../lib/artImagesApi";
import { moveSvgAsset } from "../../../lib/svgAssetsApi";
import { CollectionPage } from "./CollectionPage";

const webp = (id: string) => ({ id, category: "achievement-critters", w: 256, h: 256, bytes: 9000, rev: 1, modified: 1 });

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
  ArtImageStore._reset([webp("critter-zz-photo")]);
  ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 150, names: { en: "Critters" } });
  vi.mocked(bulkArtImages).mockClear();
  vi.mocked(moveSvgAsset).mockClear();
});

const id = "col-achievement-critters";
const page = () => screen.getByTestId(`admin-collection-page-${id}`);

describe("a collection's pictures, many at once", () => {
  it("lists SVG and WebP pictures, marking WebP", () => {
    render(<CollectionPage id={id} onBack={() => {}} />);
    expect(within(screen.getByTestId("admin-picture-critter-zz-photo")).getByText("WebP")).toBeTruthy();
    expect(screen.getAllByTestId(/^admin-picture-/).length).toBe(7);
  });

  it("selects all shown, then hides and prices them in one save", () => {
    render(<CollectionPage id={id} onBack={() => {}} />);
    const save = vi.spyOn(ShopAPI, "update");
    fireEvent.click(within(page()).getByLabelText("Select all shown (7)"));
    const bar = screen.getByTestId("picture-bulk-bar");
    expect(within(bar).getByText("7 selected")).toBeTruthy();
    fireEvent.click(within(bar).getByRole("button", { name: "Hide" }));
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.change(within(bar).getByLabelText("Price for the selected pictures"), { target: { value: "90" } });
    fireEvent.click(within(bar).getByRole("button", { name: "Set price" }));
    const pics = ShopAPI.current().collections[0].pictures ?? {};
    expect(Object.values(pics)).toHaveLength(7);
    expect(Object.values(pics).every((p) => p.hidden && p.price === 90)).toBe(true);
    save.mockRestore();
  });

  it("moves WebP pictures in one call and SVG ones each, then deletes only WebP", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<CollectionPage id={id} onBack={() => {}} />);
    fireEvent.click(within(screen.getByTestId("admin-picture-critter-zz-photo")).getByRole("checkbox"));
    fireEvent.click(within(screen.getByTestId("admin-picture-critter-watt-firefly")).getByRole("checkbox"));
    const bar = screen.getByTestId("picture-bulk-bar");
    expect(within(bar).getByText(/SVG pictures are deleted one by one/)).toBeTruthy();
    fireEvent.click(within(bar).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(bulkArtImages).toHaveBeenCalledWith(["critter-zz-photo"], "delete"));
  });

  it("moves the selection to another category", async () => {
    render(<CollectionPage id={id} onBack={() => {}} />);
    fireEvent.click(within(screen.getByTestId("admin-picture-critter-zz-photo")).getByRole("checkbox"));
    fireEvent.click(within(screen.getByTestId("admin-picture-critter-watt-firefly")).getByRole("checkbox"));
    const bar = screen.getByTestId("picture-bulk-bar");
    fireEvent.change(within(bar).getByLabelText("move to category…"), { target: { value: "garden-friends" } });
    fireEvent.click(within(bar).getByRole("button", { name: "Move" }));
    await waitFor(() => expect(moveSvgAsset).toHaveBeenCalledWith("critter-watt-firefly", { category: "garden-friends" }));
    expect(bulkArtImages).toHaveBeenCalledWith(["critter-zz-photo"], "move", "garden-friends");
  });

  it("opens the uploader preset to this collection's category", () => {
    render(<CollectionPage id={id} onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("collection-add-pictures"));
    expect(within(screen.getByTestId("picture-uploader")).getByText("Saved into: achievement-critters")).toBeTruthy();
  });
});
