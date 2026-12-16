import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { KodaHomeButton } from "./KodaHomeButton";
import { onOpenKodaHome } from "./openKodaHome";

it("closes the dialog it sits in, then asks the app to open Koda's Home on a spot", () => {
  const opened = vi.fn();
  const stop = onOpenKodaHome(opened);
  const onLeave = vi.fn();
  render(<KodaHomeButton spot="play" onLeave={onLeave} />);
  fireEvent.click(screen.getByRole("button", { name: "Koda's room" }));
  expect(onLeave).toHaveBeenCalled();
  expect(opened).toHaveBeenCalledWith("play");
  stop();
  fireEvent.click(screen.getByRole("button", { name: "Koda's room" }));
  expect(opened).toHaveBeenCalledTimes(1);
});

it("opens the room view instead when Home can turn into the room", () => {
  const opened = vi.fn();
  const stop = onOpenKodaHome(opened);
  const onOpen = vi.fn();
  render(<KodaHomeButton onOpen={onOpen} />);
  fireEvent.click(screen.getByRole("button", { name: "Koda's room" }));
  expect(onOpen).toHaveBeenCalled();
  expect(opened).not.toHaveBeenCalled();
  stop();
});
