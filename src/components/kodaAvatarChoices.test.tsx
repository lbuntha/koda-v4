import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { KodaAvatarChoices } from "./KodaAvatarChoices";

afterEach(cleanup);

it("keeps every avatar's own name, the chosen one too, and tells its story", () => {
  const { rerender } = render(<KodaAvatarChoices value="srey" choices={["srey", "dara"]} onChange={vi.fn()} />);
  for (const chosen of ["srey", "dara"] as const) {
    rerender(<KodaAvatarChoices value={chosen} choices={["srey", "dara"]} onChange={vi.fn()} />);
    expect(screen.getByText("Thana")).toBeTruthy();
    expect(screen.getByText("Dara")).toBeTruthy();
    expect(screen.getByText(chosen === "srey" ? /^Thana lives/ : /^Dara /)).toBeTruthy();
  }
});
