import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KodaAvatarChoices } from "./KodaAvatarChoices";

afterEach(cleanup);

describe("Names on the avatars", () => {
  it("shows the child's own name on the avatar they chose, and only there", () => {
    const { rerender } = render(<KodaAvatarChoices value="srey" choices={["srey", "dara"]} childName="Bopha" onChange={vi.fn()} />);
    expect(screen.getByText("Bopha")).toBeTruthy();
    expect(screen.queryByText("Sophea")).toBeNull();
    expect(screen.getByText("Dara")).toBeTruthy();

    rerender(<KodaAvatarChoices value="dara" choices={["srey", "dara"]} childName="Bopha" onChange={vi.fn()} />);
    expect(screen.getByText("Sophea")).toBeTruthy();
    expect(screen.queryByText("Dara")).toBeNull();
  });

  it("keeps the avatar's name when there is no child name", () => {
    render(<KodaAvatarChoices value="srey" choices={["srey"]} childName=" " onChange={vi.fn()} />);
    expect(screen.getByText("Sophea")).toBeTruthy();
  });
});
