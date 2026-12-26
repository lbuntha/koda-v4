import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { kodaPicture, kodaPictureId } from "../../lib/avatar";
import { KODA_AVATAR_IDS } from "../../lib/kodaAvatarIds";
import { UIAvatar } from "../ui";
import { ProfileEditModal } from "./ProfileEditModal";

const pictureOf = (name: string) => screen.getByRole("img", { name: `${name} avatar` }).querySelector("img")?.getAttribute("src");

describe("profile pictures", () => {
  it("shows a saved 3D character by its portrait", () => {
    render(<UIAvatar name="Thana" seed={kodaPicture("srey")} />);
    expect(pictureOf("Thana")).toContain("koda-srey-portrait");
  });

  it("shows the bear for a character this app does not know yet", () => {
    expect(kodaPictureId("koda:not-here-yet")).toBe("bear");
    expect(kodaPictureId("a_classic")).toBeUndefined();
    expect(kodaPictureId(null)).toBeUndefined();
  });

  it("still draws the pictures adults saved before", () => {
    render(<><UIAvatar name="StarFox" seed="art:avatar-fox" /><UIAvatar name="Classic" seed="a_classic" /></>);
    expect(screen.getByTitle("Fox avatar")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Classic avatar" }).className).toContain("rounded-full");
  });

  it("offers an adult every 3D character and saves the one picked", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<ProfileEditModal isOpen currentName="Jutta" currentSeed="a_old" onClose={() => undefined} onSave={onSave} />);
    const choices = screen.getAllByRole("radio");
    expect(choices).toHaveLength(KODA_AVATAR_IDS.length);
    expect(choices.some((choice) => (choice as HTMLInputElement).checked)).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: "Fox" }));
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ displayName: "Jutta", avatarSeed: "koda:fox" }));
  });
});
