import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const PHOTO = "photo-" + "f".repeat(64);
const ai = vi.hoisted(() => ({ generateBookImage: vi.fn(), uploadAiPicture: vi.fn() }));
vi.mock("../../library/imageGenerationApi", () => ({ generateBookImage: ai.generateBookImage, cropToShape: async (b: Blob) => b }));
vi.mock("../../library/photos", () => ({ uploadAiPicture: ai.uploadAiPicture, uploadPhoto: vi.fn(), listAiPictures: vi.fn(async () => []), PHOTO_ACCEPT: "image/*" }));
vi.mock("../../puzzles/ui/WordPicture", () => ({ WordPicture: () => null }));

import { PicturePicker } from "./PicturePicker";

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = vi.fn(() => "blob:made");
  URL.revokeObjectURL = vi.fn();
  ai.generateBookImage.mockResolvedValue(new Blob(["x"]));
  ai.uploadAiPicture.mockResolvedValue(PHOTO);
});

describe("making a picture with AI", () => {
  it("starts from the word and its meaning, shows it first, and keeps it only when used", async () => {
    const onChange = vi.fn();
    render(<PicturePicker value={null} label="moon" prompt="ខែ (moon)" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose a picture for moon" }));
    expect((screen.getByLabelText("Describe the picture") as HTMLInputElement).value).toBe("ខែ (moon)");
    fireEvent.change(screen.getByLabelText("Look"), { target: { value: "painted" } });
    fireEvent.click(screen.getByRole("button", { name: "Make with AI" }));
    expect(await screen.findByRole("img", { name: "The picture AI made" })).toBeTruthy();
    expect(ai.generateBookImage).toHaveBeenCalledWith(expect.stringContaining("ខែ (moon)"), "portrait", "gemini", "painted");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use it" }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(PHOTO));
  });
});
