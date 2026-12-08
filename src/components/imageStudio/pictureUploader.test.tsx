import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("../../lib/artImagesApi", () => ({ saveArtImage: vi.fn(async () => ({})) }));
vi.mock("../../lib/svgAssetsApi", () => ({ saveSvgAsset: vi.fn(async () => ({})), listSvgAssets: vi.fn(async () => []) }));
vi.mock("../../lib/pictureUpload", async (orig) => ({
  ...(await orig<typeof import("../../lib/pictureUpload")>()),
  prepareRaster: vi.fn(async () => ({ blob: new Blob(["w"], { type: "image/webp" }), w: 10, h: 10, converted: true })),
}));

import { saveArtImage } from "../../lib/artImagesApi";
import { saveSvgAsset } from "../../lib/svgAssetsApi";
import { PictureUploader } from "./PictureUploader";

URL.createObjectURL = vi.fn(() => "blob:x");
URL.revokeObjectURL = vi.fn();

const file = (name: string, type: string, body = "x") => new File([body], name, { type });

describe("PictureUploader", () => {
  it("names files, flags replacements and clashes, then uploads WebP and SVG into the category", async () => {
    const onDone = vi.fn();
    render(<PictureUploader category="sea-friends" existingIds={new Set(["river-dolphin"])} onDone={onDone} />);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>`;
    fireEvent.change(screen.getByLabelText("Choose files"), {
      target: { files: [file("River Dolphin.png", "image/png"), file("Crab.svg", "image/svg+xml", svg), file("crab.webp", "image/webp"), file("notes.txt", "text/plain")] },
    });
    expect(screen.queryByTestId("upload-row-notes")).toBeNull();
    expect(within(screen.getByTestId("upload-row-river-dolphin")).getByText(/replaces the picture/)).toBeTruthy();
    expect(screen.getAllByText("Two pictures have this name. Change one.")).toHaveLength(2);
    expect(screen.getByTestId("upload-all").textContent).toContain("Upload (1)");

    fireEvent.change(screen.getByLabelText("Name for crab.webp"), { target: { value: "crab-photo" } });
    expect(screen.getByTestId("upload-all").textContent).toContain("Upload (3)");
    fireEvent.click(screen.getByTestId("upload-all"));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(3));
    expect(saveArtImage).toHaveBeenCalledWith("river-dolphin", "sea-friends", expect.any(Blob));
    expect(saveArtImage).toHaveBeenCalledWith("crab-photo", "sea-friends", expect.any(Blob));
    expect(saveSvgAsset).toHaveBeenCalledWith("crab", expect.stringContaining("<svg"), "sea-friends");
    expect(screen.getAllByText("Saved")).toHaveLength(3);
  });
});
