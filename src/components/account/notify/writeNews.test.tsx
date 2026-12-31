import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ newsReach: vi.fn(), testNews: vi.fn(), writeNews: vi.fn() }));
vi.mock("../../../lib/push", async (original) => ({ ...(await original<object>()), ...api }));

import { WriteNews, nextNews } from "./WriteNews";

const group = { id: "news" as const, on: true, phone: true, email: true, weekday: 2, hour: 18, dailyHour: null, days: null };

beforeEach(() => {
  api.newsReach.mockReset().mockResolvedValue({ families: 3, people: 4 });
  api.writeNews.mockReset().mockResolvedValue({ id: "n", title: "", message: "", grades: null, status: "sent", sendAt: "2026-12-30T11:00:00Z", families: 3, people: 4 });
});

describe("Write news", () => {
  it("finds the next news evening", () => {
    const wednesday = new Date(2026, 11, 30, 17, 0);
    expect(nextNews(2, 18, wednesday)).toEqual(new Date(2026, 11, 30, 18, 0));
    expect(nextNews(2, 17, wednesday)).toEqual(new Date(2027, 0, 6, 17, 0));
    expect(nextNews(0, 9, wednesday)).toEqual(new Date(2027, 0, 4, 9, 0));
  });

  it("says who it reaches before anything is sent, and forgets that on an edit", async () => {
    render(<WriteNews group={group} onBack={() => {}} />);
    const next = screen.getByRole("button", { name: "Next" });
    expect((next as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("What is new?"), { target: { value: "Grade 2 maths" } });
    fireEvent.change(screen.getByLabelText("Why it helps"), { target: { value: "Bigger sums." } });
    fireEvent.click(screen.getByRole("radio", { name: "Pick grades" }));
    fireEvent.click(screen.getByRole("button", { name: "Grade 2" }));
    fireEvent.click(screen.getByRole("radio", { name: "Now" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("4 people in 3 families")).toBeTruthy();
    expect(api.writeNews).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Why it helps"), { target: { value: "Bigger numbers." } });
    expect(screen.queryByText("4 people in 3 families")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("button", { name: "Send now" }));

    await waitFor(() => expect(api.writeNews).toHaveBeenCalledWith({
      title: "Grade 2 maths", message: "Bigger numbers.", km: null, grades: [2], image: null, sendAt: null,
    }));
    expect(await screen.findByText("Sent to 4 people")).toBeTruthy();
  });
});
