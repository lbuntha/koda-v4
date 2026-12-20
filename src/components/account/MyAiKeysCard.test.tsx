import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { request } from "../../lib/sync";
import { MyAiKeysCard } from "./MyAiKeysCard";

vi.mock("../../lib/sync", () => ({ accessToken: async () => "token", request: vi.fn(), ApiError: class extends Error {} }));

it("links to Koda TTS and clears the VoxCPM key after saving", async () => {
  const reply = { keys: [], available: true, shared: false };
  vi.mocked(request).mockResolvedValueOnce(reply).mockResolvedValueOnce({})
    .mockResolvedValueOnce({ ...reply, keys: [{ provider: "vox", last4: "1234" }] });
  render(<MyAiKeysCard />);
  const card = within(screen.getByText("VoxCPM").closest("li")!);
  expect(card.getByRole("link").getAttribute("href")).toBe("https://tts.learnwithkoda.tech/studio/api");
  const field = card.getByLabelText(/VoxCPM/) as HTMLInputElement;
  const key = "example-private-voice-key-1234";
  fireEvent.change(field, { target: { value: key } });
  fireEvent.click(card.getByRole("button"));
  await waitFor(() => expect(request).toHaveBeenCalledWith("/me/ai-keys/vox", { method: "PUT", token: "token", body: { key } }));
  await card.findByText(/1234/);
  expect(field.value).toBe("");
  expect(document.body.textContent).not.toContain(key);
});
