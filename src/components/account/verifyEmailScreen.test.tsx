import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const verifyEmail = vi.fn();
vi.mock("../../lib/sync", () => ({ SessionAPI: { verifyEmail: (token: string) => verifyEmail(token) } }));

const { VerifyEmailScreen } = await import("./VerifyEmailScreen");

beforeEach(() => {
  verifyEmail.mockReset();
  window.history.replaceState({}, "", "/verify-email?token=abc");
});

/* The new session can reload the app before the answer is drawn. A reload that
   still carried the token told the parent their good link was already used. */
it("takes the link off the address before spending it", async () => {
  verifyEmail.mockImplementation(async () => expect(window.location.search).toBe(""));
  render(<VerifyEmailScreen token="abc" onDone={vi.fn()} />);
  expect(await screen.findByText("Email verified")).toBeTruthy();
});

it("keeps the link for another try when there is no internet", async () => {
  verifyEmail.mockRejectedValue(Object.assign(new Error(), { isOffline: true }));
  render(<VerifyEmailScreen token="abc" onDone={vi.fn()} />);
  await screen.findByText("Link not accepted");
  expect(window.location.search).toBe("?token=abc");
});
