import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BadgeArtworkModal } from "./BadgeArtworkModal";

const saveImage = vi.hoisted(() => vi.fn());
vi.mock("../lib/svgAssetsApi", () => ({ saveBadgeImage: saveImage }));

const asset = { id: "badge-first-steps", category: "badges", markup: "", editable: true };
const data = "data:image/webp;base64,UklGRg==";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  saveImage.mockReset();
});

it("prepares a centered WebP, previews it, and saves only on request", async () => {
  const drawImage = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 800, height: 400, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(data);
  saveImage.mockResolvedValue({ ...asset, badgeImage: data });
  const onSaved = vi.fn();
  render(<BadgeArtworkModal asset={asset} canEdit onSaved={onSaved} onClose={() => undefined} />);

  fireEvent.change(screen.getByLabelText(/Choose a replacement image/), {
    target: { files: [new File(["pixels"], "replacement.png", { type: "image/png" })] },
  });
  await waitFor(() => expect(screen.getByRole("img").getAttribute("src")).toBe(data));
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 96, 384, 192);
  expect(saveImage).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Save image" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ ...asset, badgeImage: data }));
  expect(saveImage).toHaveBeenCalledWith(asset.id, "UklGRg==");
});

it("can clear the replacement and return to the original artwork", async () => {
  const onSaved = vi.fn();
  saveImage.mockResolvedValue({ ...asset, badgeImage: null });
  render(<BadgeArtworkModal asset={{ ...asset, badgeImage: data }} canEdit onSaved={onSaved} onClose={() => undefined} />);

  fireEvent.click(screen.getByRole("button", { name: "Remove image override" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ ...asset, badgeImage: null }));
  expect(saveImage).toHaveBeenCalledWith(asset.id, null);
});
