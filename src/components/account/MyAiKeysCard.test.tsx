import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { request } from "../../lib/sync";
import { MyAiKeysCard } from "./MyAiKeysCard";

vi.mock("../../lib/sync", () => ({ accessToken: async () => "token", request: vi.fn(), ApiError: class extends Error {} }));

it("offers an admin every provider and clears a key after saving", async () => {
  const reply = { keys: [], available: true, shared: false, studioAi: true };
  vi.mocked(request).mockResolvedValueOnce(reply).mockResolvedValueOnce({})
    .mockResolvedValueOnce({ ...reply, keys: [{ provider: "gemini", last4: "1234" }] });
  render(<MyAiKeysCard />);
  const card = within((await screen.findByText("Gemini")).closest("li")!);
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
  const field = card.getByLabelText(/Gemini/) as HTMLInputElement;
  const key = "example-private-voice-key-1234";
  fireEvent.change(field, { target: { value: key } });
  fireEvent.click(card.getByRole("button"));
  await waitFor(() => expect(request).toHaveBeenCalledWith("/me/ai-keys/gemini", { method: "PUT", token: "token", body: { key } }));
  await card.findByText(/1234/);
  expect(field.value).toBe("");
  expect(document.body.textContent).not.toContain(key);
});

it("offers a content maker who is not an admin only their Koda Voice key", async () => {
  vi.mocked(request).mockResolvedValueOnce({ keys: [], available: true, shared: false, studioAi: false });
  render(<MyAiKeysCard />);
  await screen.findByText("Koda Voice");
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.queryByText("Gemini")).toBeNull();
});
