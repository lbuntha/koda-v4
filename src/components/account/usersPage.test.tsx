import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { request } from "../../lib/sync";
import { translate } from "../../lib/i18n";
import { UsersPage } from "./UsersPage";
import { daysAgo, matchOf, type Person } from "./users/usersApi";

let rights = new Set(["user:manage", "system:write"]);
vi.mock("../../lib/sync", () => ({
  accessToken: async () => "token",
  request: vi.fn(),
  usePermissions: () => ({ can: (right: string) => rights.has(right) }),
}));

const person = (id: string, over: Partial<Person> = {}): Person => ({
  id, email: `${id}@example.com`, displayName: `Parent ${id}`, avatarSeed: id, platformRole: "none", status: "active",
  memberships: [{ familyId: `f-${id}`, familyName: `House ${id}`, role: "owner", planId: "free", planName: "Free", live: false, endsAt: null }],
  activeSessionCount: 1, notifiedBrowserCount: 0, createdAt: "2026-12-01T00:00:00Z", lastActiveAt: null, isYou: false,
  emailConfirmed: true, children: [{ id: `c-${id}`, name: "Mia", birthYear: null }], undoIds: [], inviteSent: null, ...over,
});
const people = [person("a"), person("b", { emailConfirmed: false }), person("me", { isYou: true })];
type Call = { path: string; method: string; body: any };
let calls: Call[] = [];

beforeEach(() => {
  rights = new Set(["user:manage", "system:write"]);
  calls = [];
  vi.mocked(request).mockReset().mockImplementation(async (path: string, options: any = {}) => {
    calls.push({ path, method: options.method ?? "GET", body: options.body });
    if (path === "/admin/users/overview") return { parents: 3, children: 3, staff: 1, needs: { unconfirmed: 1, quiet: 0, ending: 0, suspended: 0 } };
    if (path === "/admin/roles") return { roles: [{ id: "admin", name: "Admin", description: "Everything" }] };
    if (path === "/billing/plans") return { plans: [{ planId: "free", name: "Free", priceCents: 0 }, { planId: "family", name: "Family", priceCents: 499 }] };
    if (path === "/admin/users/bulk") return { results: options.body.userIds.map((id: string) => ({ id, ok: true, error: null, code: null })), undoIds: ["h1"] };
    if (path === "/admin/users/history/undo") return { results: [{ id: "h1", ok: true }], undoIds: [] };
    if (path === "/admin/cleanup/users/preview") return { users: [{ ownedFamilies: [{ familyName: "House a", learners: 1, otherMembers: [] }] }] };
    if (path === "/admin/cleanup/users/delete") return { results: [{ id: "a", deleted: true, error: null }] };
    if (path === "/admin/users/a") return options.method === "PATCH" ? { ...people[0], undoIds: ["h2"] } : { user: people[0], children: [{ ...people[0].children[0], familyId: "f-a", lastPlayedAt: null }], otherParents: [], history: [] };
    return { users: people, page: 1, pageSize: 20, total: 3, pages: 1 };
  });
});
const sent = (path: string) => calls.filter((one) => one.path === path && one.method !== "GET");
const lists = () => calls.filter((one) => one.path.startsWith("/admin/users?")).map((one) => new URLSearchParams(one.path.split("?")[1]));

it("finds a person by their child, among everyone", async () => {
  render(<UsersPage />);
  await screen.findByText("Parent a");
  expect(lists()[0].get("group")).toBe("families");
  fireEvent.change(screen.getByLabelText("Parent, child, family or email"), { target: { value: "mia" } });
  await waitFor(() => expect(lists().at(-1)!.get("q")).toBe("mia"));
  expect(lists().at(-1)!.get("group")).toBeNull();
  expect(await screen.findAllByText("Parent of Mia")).toHaveLength(3);
});

it("opens a list of people who need help, and closes it again", async () => {
  render(<UsersPage />);
  const card = await screen.findByRole("button", { name: /^1Email not confirmed/ });
  fireEvent.click(card);
  await waitFor(() => expect(lists().at(-1)!.get("need")).toBe("unconfirmed"));
  fireEvent.click(card);
  await waitFor(() => expect(lists().at(-1)!.get("need")).toBeNull());
});

it("gives a plan to everyone ticked, never to yourself, and takes it back", async () => {
  render(<UsersPage />);
  await screen.findByText("Parent a");
  expect((screen.getByLabelText("Select Parent me") as HTMLInputElement).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText("Select everyone on this page"));
  fireEvent.click(await screen.findByRole("button", { name: "Give a plan" }));
  fireEvent.click(screen.getByRole("button", { name: "Give this plan" }));
  await screen.findByText("Plan given to 2 people.");
  expect(sent("/admin/users/bulk")[0].body).toEqual({ userIds: ["a", "b"], action: "plan", planId: "family", months: 3 });
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await screen.findByText("Put back as it was.");
  expect(sent("/admin/users/history/undo")[0].body).toEqual({ ids: ["h1"] });
});

it("deletes only after the word is typed", async () => {
  render(<UsersPage />);
  fireEvent.click((await screen.findByText("Parent a")).closest("button")!);
  const panel = await screen.findByRole("dialog");
  fireEvent.click(await within(panel).findByRole("button", { name: "Delete" }));
  await within(panel).findByText(/House a and 1 child/);
  const go = within(panel).getByRole("button", { name: "Delete for good" }) as HTMLButtonElement;
  expect(go.disabled).toBe(true);
  fireEvent.change(within(panel).getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
  expect(go.disabled).toBe(false);
  await act(async () => { fireEvent.click(go); });
  expect(sent("/admin/cleanup/users/delete")[0].body).toEqual({ userIds: ["a"] });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("suspends one person with a reason", async () => {
  render(<UsersPage />);
  fireEvent.click((await screen.findByText("Parent a")).closest("button")!);
  const panel = await screen.findByRole("dialog");
  fireEvent.click(await within(panel).findByRole("button", { name: "Suspend" }));
  fireEvent.change(within(panel).getByLabelText("Reason, for your team only"), { target: { value: "Shared" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Suspend" }));
  await screen.findByText("1 person suspended.");
  expect(sent("/admin/users/a")[0].body).toEqual({ status: "suspended", reason: "Shared" });
});

it("hides plans and deletion from someone without the operator right, and everything from others", async () => {
  rights = new Set(["user:manage"]);
  const { unmount } = render(<UsersPage />);
  fireEvent.click((await screen.findByText("Parent a")).closest("button")!);
  const panel = await screen.findByRole("dialog");
  await within(panel).findByRole("button", { name: "Suspend" });
  expect(within(panel).queryByRole("button", { name: "Delete" })).toBeNull();
  expect(within(panel).queryByRole("button", { name: "Change plan" })).toBeNull();
  unmount();
  rights = new Set();
  calls = [];
  render(<UsersPage />);
  expect(screen.queryByText("Parent a")).toBeNull();
  expect(calls).toEqual([]);
});

it("counts days by the calendar and names why someone matched", () => {
  const now = new Date(2027, 0, 2, 0, 30);
  expect(daysAgo(translate, new Date(2027, 0, 1, 23, 50).toISOString(), now)).toBe("yesterday");
  expect(daysAgo(translate, new Date(2026, 10, 1).toISOString(), now)).toBe("2 months ago");
  expect(matchOf(people[0], "parent a")).toBeNull();
  expect(matchOf(people[0], "house a")).toEqual({ kind: "family", name: "House a" });
  expect(matchOf(people[0], "aunt")).toBe("other");
});
