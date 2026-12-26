import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Signing up, for the two people who do it: somebody setting Koda up for their
 * children, and somebody learning on their own.
 *
 * The third assertion is a regression: Google's button used to be re-rendered
 * whenever the form switched tabs, and rebuilding that iframe is the blink a
 * person sees when they press "Create account".
 */

const signUp = vi.fn();

vi.mock("../../lib/sync", () => ({
  ApiError: class ApiError extends Error {},
  SessionAPI: {
    signUp: (...args: unknown[]) => signUp(...args),
    join: vi.fn(),
    signIn: vi.fn(),
    signInWithGoogle: vi.fn(),
    resendVerification: vi.fn(),
  },
  request: vi.fn(),
}));

vi.mock("../../lib/themeSystem", () => ({
  themeSystem: { field: () => "", button: () => "", flash: () => "" },
}));

vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

const { AccountForm } = await import("./AccountForm");

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  signUp.mockReset().mockResolvedValue({ accessToken: "a" });
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "client-123");
});

afterEach(() => vi.unstubAllEnvs());

const startSignUp = () => {
  render(<AccountForm initialMode="signUp" />);
  fireEvent.click(screen.getByRole("button", { name: "Use email" }));
};

describe("creating an account", () => {
  it("asks a parent for an email and a password, nothing else", async () => {
    startSignUp();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("By continuing, you confirm you are 15 or older.")).toBeTruthy();
    fill("Email", "dara@example.com");
    fill("Password", "correct horse battery");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(signUp).toHaveBeenCalledWith("dara@example.com", "correct horse battery", "My family", "parent"),
    );
  });

  it("creates a learner's own account", async () => {
    startSignUp();
    fireEvent.click(screen.getByRole("button", { name: "I want to learn myself" }));
    fill("Email", "sam@example.com");
    fill("Password", "correct horse battery");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(signUp).toHaveBeenCalledWith("sam@example.com", "correct horse battery", "My learning space", "student"),
    );
  });

  it("shows the email fields at once when Google is not set up", () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");
    render(<AccountForm initialMode="signUp" />);
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Use email" })).toBeNull();
  });

  it("opens on the code for a child who has one", () => {
    render(<AccountForm initialMethod="childCode" />);
    expect(screen.getByRole("heading", { name: "Type your child code" })).toBeTruthy();
    expect(screen.getByLabelText("Child code")).toBeTruthy();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("shows no programmer's comment on the page", () => {
    const { container } = render(<AccountForm initialMode="signUp" />);
    expect(container.textContent).not.toMatch(/\/\*|\*\//);
  });

  it("keeps Google's button in place when the form changes", () => {
    const { container } = render(<AccountForm />);
    const before = container.querySelector("[data-google-block]");
    fireEvent.click(screen.getByRole("button", { name: "New here? Create an account" }));

    // The same node, not a new one: re-mounting it rebuilds Google's iframe,
    // which is the flash this test exists to catch.
    expect(container.querySelector("[data-google-block]")).toBe(before);
  });
});
