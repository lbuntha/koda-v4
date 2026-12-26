import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What a lost connection may and may not do to a signed-in device.
 *
 * The gate in App.tsx means "no session" now equals "no app", so the rules that
 * used to be a nicety are load-bearing: offline must never clear a session, and
 * a server that says the session is gone must.
 */

const STORAGE_KEY = "koda_session_v1";

const storedSession = (overrides: Record<string, unknown> = {}) => ({
  accessToken: "access-token",
  refreshToken: "refresh-token",
  // Comfortably valid, so nothing refreshes unless a test wants it to.
  expiresAt: Date.now() + 10 * 60 * 1000,
  deviceId: "d_1",
  familyId: "f_1",
  role: "owner",
  email: "parent@example.com",
  ...overrides,
});

const loadSession = async () => {
  const module = await import("./session");
  return module.SessionAPI;
};

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a signed-in device that loses the network", () => {
  it("does not verify an expired access token after renewal loses connectivity", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession({ expiresAt: 0 })));
    const fetch = vi.fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ ok: false, status: 401, json: async () => ({ error: { code: "token_expired" } }) });
    vi.stubGlobal("fetch", fetch);
    const session = await loadSession();

    await expect(session.verify()).resolves.toBe(true);
    expect(session.current()).not.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toContain("/auth/refresh");
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it("keeps offline access when the server reports expiry and renewal is unavailable", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ error: { code: "token_expired" } }) })
      .mockRejectedValueOnce(new TypeError("Failed to fetch")));
    const session = await loadSession();
    await expect(session.verify()).resolves.toBe(true);
    expect(session.current()).not.toBeNull();
  });

  it("keeps the session when the fetch itself fails", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const SessionAPI = await loadSession();
    await expect(SessionAPI.verify()).resolves.toBe(true);
    expect(SessionAPI.current()).not.toBeNull();
  });

  it("keeps the session when the data service is down behind the proxy", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ error: { code: "api_unreachable", message: "not running" } }),
      }),
    );

    const SessionAPI = await loadSession();
    await expect(SessionAPI.verify()).resolves.toBe(true);
    expect(SessionAPI.current()).not.toBeNull();
  });

  it("keeps the session when the token is stale and refresh cannot reach anyone", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedSession({ expiresAt: Date.now() - 1000 })),
    );
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const SessionAPI = await loadSession();
    await SessionAPI.verify();
    expect(SessionAPI.current()?.email).toBe("parent@example.com");
  });
});

describe("refreshing across tabs", () => {
  const pair = { accessToken: "fresh-access", refreshToken: "fresh-refresh", expiresIn: 900,
    deviceId: "d_1", familyId: "f_1", role: "owner" };
  const response = { ok: true, status: 200, json: async () => pair };

  it("uses a token already renewed by another tab", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession({ expiresAt: 0 })));
    const first = await loadSession();
    vi.resetModules();
    const second = await loadSession();
    const fetch = vi.fn().mockResolvedValueOnce(response).mockResolvedValue({
      ok: false, status: 401, json: async () => ({ error: { code: "refresh_invalid" } }),
    });
    vi.stubGlobal("fetch", fetch);

    await first.refresh();
    await second.refresh();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(second.current()?.refreshToken).toBe(pair.refreshToken);
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it("serializes simultaneous renewal in different tabs", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession({ expiresAt: 0 })));
    let queue = Promise.resolve();
    const lock = vi.fn((_name: string, callback: () => Promise<unknown>) => {
      const result = queue.then(callback);
      queue = result.then(() => undefined);
      return result;
    });
    vi.stubGlobal("navigator", { locks: { request: lock } });
    const first = await loadSession();
    vi.resetModules();
    const second = await loadSession();
    const fetch = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetch);

    await Promise.all([first.refresh(), second.refresh()]);
    expect(lock).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(first.current()?.refreshToken).toBe(pair.refreshToken);
    expect(second.current()?.refreshToken).toBe(pair.refreshToken);
  });

  it("does not clear a newer saved session when an older refresh is rejected", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession({ expiresAt: 0 })));
    const session = await loadSession();
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession({ refreshToken: "other-tab-token" })));
      return { ok: false, status: 401, json: async () => ({ error: { code: "refresh_invalid" } }) };
    }));
    await session.refresh();
    expect(session.current()?.refreshToken).toBe("other-tab-token");
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it("does not restore a session signed out while renewal was in progress", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession({ expiresAt: 0 })));
    const session = await loadSession();
    let finish!: (value: typeof response) => void;
    vi.stubGlobal("fetch", vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockResolvedValue({ ok: true, status: 204 }));
    const refreshing = session.refresh();
    await session.signOut();
    finish(response);
    await refreshing;
    expect(session.current()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe("a server having trouble", () => {
  it("does not sign anybody out on a 500", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: { code: "server_error", message: "Something went wrong." } }),
      }),
    );

    const SessionAPI = await loadSession();
    await expect(SessionAPI.verify()).resolves.toBe(true);
    expect(SessionAPI.current()).not.toBeNull();
  });

  it("does not sign anybody out while it is restarting", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ error: { code: "bad_gateway", message: "Upstream is restarting." } }),
      }),
    );

    const SessionAPI = await loadSession();
    await SessionAPI.verify();
    expect(SessionAPI.current()).not.toBeNull();
  });
});

describe("something that is not the data service answering", () => {
  /**
   * A captive portal, a school proxy, a CDN edge that has lost the origin.
   *
   * All of them answer 401 or 403 with a page of HTML, and none of them knows
   * anything about this session — but the client used to read the status alone,
   * so half-joining a hotel network signed a child out of a tablet that would
   * have worked perfectly offline. The service always sends its own error
   * envelope (`errors.py`), so its absence is the tell.
   */
  it("does not sign anybody out on a portal's 401", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        // A login page, not an answer about this token.
        json: async () => {
          throw new SyntaxError("Unexpected token '<'");
        },
      }),
    );

    const SessionAPI = await loadSession();
    await expect(SessionAPI.verify()).resolves.toBe(true);
    expect(SessionAPI.current()).not.toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it("keeps the session when a proxy refuses the renewal", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedSession({ expiresAt: Date.now() - 1000 })),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 403, json: async () => null }),
    );

    const SessionAPI = await loadSession();
    await SessionAPI.verify();
    expect(SessionAPI.current()).not.toBeNull();
  });
});

describe("a session the server no longer honours", () => {
  it("is cleared when /auth/me rejects it", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: "unauthorized", message: "Sign in to continue." } }),
      }),
    );

    const SessionAPI = await loadSession();
    await expect(SessionAPI.verify()).resolves.toBe(false);
    expect(SessionAPI.current()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("is cleared when a refresh is refused — the device was revoked", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedSession({ expiresAt: Date.now() - 1000 })),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: "refresh_invalid", message: "Please sign in again." } }),
      }),
    );

    const SessionAPI = await loadSession();
    await SessionAPI.verify();
    expect(SessionAPI.current()).toBeNull();
  });
});

describe("signing out", () => {
  it("clears this device even when the server cannot be told", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const SessionAPI = await loadSession();
    await SessionAPI.signOut();
    expect(SessionAPI.current()).toBeNull();
  });
});

describe("email verification", () => {
  it("does not create a local session while signup is waiting for email", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          verificationRequired: true,
          email: "parent@example.com",
          emailSent: true,
        }),
      }),
    );

    const SessionAPI = await loadSession();
    const result = await SessionAPI.signUp(
      "parent@example.com",
      "password",
      "My family",
    );
    expect(result).toMatchObject({ verificationRequired: true, emailSent: true });
    expect(SessionAPI.current()).toBeNull();
  });

  it("activates the session returned by a valid verification link", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).endsWith("/auth/email/verify")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            accessToken: "verified-access",
            refreshToken: "verified-refresh",
            expiresIn: 900,
            deviceId: "d_verified",
            familyId: "f_verified",
            role: "owner",
            permissions: [],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          userId: "u_verified",
          email: "parent@example.com",
          displayName: null,
          avatarSeed: "a_verified",
          familyId: "f_verified",
          familyName: "My family",
          role: "owner",
          platformRole: "none",
          learnerId: null,
          learnerName: null,
          learnerBirthYear: null,
          permissions: [],
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    await SessionAPI.verifyEmail("one-time-token");
    expect(SessionAPI.current()?.email).toBe("parent@example.com");
    expect(SessionAPI.current()?.refreshToken).toBe("verified-refresh");
  });

  it("only confirms the address on a device already in use", async () => {
    localStorage.setItem("koda_session_v1", JSON.stringify(storedSession({ emailVerified: false })));
    const fetchMock = vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () => (String(url).endsWith("/auth/email/verify") ? { emailConfirmed: true } : { emailVerified: true }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    const before = SessionAPI.current()?.refreshToken;
    await SessionAPI.verifyEmail("one-time-token");
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ token: "one-time-token", confirmOnly: true });
    expect(SessionAPI.current()?.refreshToken).toBe(before);
    expect(SessionAPI.current()?.emailVerified).toBe(true);
  });
});

describe("Google sign-in", () => {
  it("exchanges the Google credential and stores the ordinary Koda session", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).endsWith("/auth/google")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            accessToken: "google-access",
            refreshToken: "google-refresh",
            expiresIn: 900,
            deviceId: "d_google",
            familyId: "f_google",
            role: "owner",
            permissions: ["learner:read"],
          }),
        };
      }
      expect(init?.headers).toMatchObject({ Authorization: "Bearer google-access" });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          userId: "u_google",
          email: "parent@gmail.com",
          displayName: "Sokha Parent",
          avatarSeed: "a_google_parent",
          familyId: "f_google",
          familyName: "Sokha's family",
          role: "owner",
          platformRole: "none",
          learnerId: null,
          learnerName: null,
          learnerBirthYear: null,
          permissions: ["learner:read"],
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    const session = await SessionAPI.signInWithGoogle(
      "google-id-token",
      true,
      "parent",
    );

    const exchange = fetchMock.mock.calls[0];
    expect(exchange[0]).toContain("/auth/google");
    expect(JSON.parse(String(exchange[1]?.body))).toMatchObject({
      credential: "google-id-token",
      createAccount: true,
      accountType: "parent",
      ageConfirmed: true,
    });
    expect(session.email).toBe("parent@gmail.com");
    expect(SessionAPI.current()?.refreshToken).toBe("google-refresh");
  });
});

/**
 * Switching between the accounts this device remembers.
 *
 * The stored pair for an account you are not currently using is as old as the
 * moment you left it, so switching has to put it to the server before the
 * reload rather than after — a page that has already started tearing down
 * cannot save the rotated token, and the account is then stuck on a refresh
 * token the server has retired.
 */
describe("switching to a remembered account", () => {
  const ACCOUNTS_KEY = "koda_accounts_v1";

  const stale = (overrides: Record<string, unknown> = {}) =>
    storedSession({ expiresAt: Date.now() - 60 * 60 * 1000, ...overrides });

  const child = (overrides: Record<string, unknown> = {}) =>
    stale({
      deviceId: "d_child",
      role: "child",
      refreshToken: "child-refresh",
      email: undefined,
      learnerId: "l_1",
      learnerName: "Thana",
      ...overrides,
    });

  const jsonOk = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
  const rejected = {
    ok: false,
    status: 401,
    json: async () => ({ error: { code: "bad_refresh", message: "no" } }),
  };

  beforeEach(() => {
    // The switch ends in a reload, which jsdom cannot perform.
    vi.stubGlobal("location", { ...window.location, reload: vi.fn() });
  });

  it("refreshes the target's token before that session becomes the app's", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([storedSession(), child()]));
    const fetchMock = vi.fn().mockResolvedValue(
      jsonOk({
        accessToken: "fresh-access",
        refreshToken: "fresh-refresh",
        expiresIn: 900,
        deviceId: "d_child",
        familyId: "f_1",
        role: "child",
        permissions: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    await expect(SessionAPI.switchAccount("d_child")).resolves.toBe(true);

    expect(fetchMock.mock.calls[0][0]).toContain("/auth/refresh");
    // The rotated pair is what the reloading page will pick up, not the pair
    // that was already spent getting it.
    expect(SessionAPI.current()?.refreshToken).toBe("fresh-refresh");
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    expect(saved.refreshToken).toBe("fresh-refresh");
    expect(saved.learnerName).toBe("Thana");
  });

  it("reopens a child from the parent when the saved child session is dead", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([storedSession(), child()]));
    const fetchMock = vi.fn(async (url: string) =>
      String(url).includes("/auth/switch/")
        ? jsonOk({
            accessToken: "switched-access",
            refreshToken: "switched-refresh",
            expiresIn: 900,
            deviceId: "d_child_2",
            familyId: "f_1",
            role: "child",
            permissions: [],
          })
        : rejected,
    );
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    await expect(SessionAPI.switchAccount("d_child")).resolves.toBe(true);

    expect(SessionAPI.current()?.role).toBe("child");
    expect(SessionAPI.current()?.learnerName).toBe("Thana");
    expect(SessionAPI.current()?.refreshToken).toBe("switched-refresh");
  });

  it("refuses the switch and forgets the account rather than signing this device out", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    localStorage.setItem(
      ACCOUNTS_KEY,
      JSON.stringify([storedSession(), stale({ deviceId: "d_2", email: "other@example.com" })]),
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(rejected));

    const SessionAPI = await loadSession();
    await expect(SessionAPI.switchAccount("d_2")).rejects.toThrow(/sign in again/i);

    // The account in use is untouched — the failure belonged to the other one.
    expect(SessionAPI.current()?.deviceId).toBe("d_1");
    expect(SessionAPI.accounts().map((a) => a.deviceId)).not.toContain("d_2");
  });

  /**
   * A learner may not resume an account from another household.
   *
   * The switcher lists what this browser has signed into, which for a family
   * tablet is the point and for a student is two unrelated families side by
   * side. The PIN cannot speak for the second one — `GET /family/pin` answers
   * about the caller's family, so a student's own family, which has none, was
   * asked whether a *parent's* account needed one and said no.
   */
  const otherFamilyAdult = (overrides: Record<string, unknown> = {}) =>
    stale({
      deviceId: "d_other",
      familyId: "f_2",
      role: "owner",
      refreshToken: "other-refresh",
      email: "someone@example.com",
      ...overrides,
    });

  const student = (overrides: Record<string, unknown> = {}) =>
    storedSession({
      deviceId: "d_student",
      familyId: "f_1",
      role: "student",
      email: "jutta@example.com",
      learnerId: "l_self",
      learnerName: "Jutta",
      ...overrides,
    });

  it("refuses to open another family's account from a learner's session", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(student()));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([student(), otherFamilyAdult()]));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    await expect(SessionAPI.switchAccount("d_other")).rejects.toThrow(/sign in again/i);

    // No stored token was put to the server: the refusal is the whole exchange.
    expect(fetchMock).not.toHaveBeenCalled();
    // The student stays where they were, and the list stops offering what it
    // cannot open.
    expect(SessionAPI.current()?.deviceId).toBe("d_student");
    expect(SessionAPI.accounts().map((a) => a.deviceId)).not.toContain("d_other");
  });

  it("never asks another family's PIN, because that PIN is not theirs to ask", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(student()));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([student(), otherFamilyAdult()]));
    const fetchMock = vi.fn().mockResolvedValue(jsonOk({ isSet: true }));
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();

    // Answering "yes" here would be the student's own family answering for a
    // household it has nothing to do with.
    await expect(SessionAPI.switchNeedsPin("d_other")).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still lets a child reach the parent on the same family's tablet", async () => {
    // The case the guard was built for, unchanged: one household, one PIN, and
    // the switch asks for it rather than refusing outright.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(child({ expiresAt: Date.now() + 600_000 })));
    localStorage.setItem(
      ACCOUNTS_KEY,
      JSON.stringify([child({ expiresAt: Date.now() + 600_000 }), storedSession()]),
    );
    const fetchMock = vi.fn().mockResolvedValue(jsonOk({ isSet: true }));
    vi.stubGlobal("fetch", fetchMock);

    const SessionAPI = await loadSession();
    await expect(SessionAPI.switchNeedsPin("d_1")).resolves.toBe(true);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/family/pin");
  });

  it("still switches when there is no network at all", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([storedSession(), child()]));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const SessionAPI = await loadSession();
    await expect(SessionAPI.switchAccount("d_child")).resolves.toBe(true);
    expect(SessionAPI.current()?.learnerName).toBe("Thana");
  });
});

describe("withFreshToken", () => {
  it("renews a token the server calls expired and sends once more", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ...storedSession({ accessToken: "fresh-token" }), expiresIn: 900 }),
    });
    vi.stubGlobal("fetch", fetch);
    const { withFreshToken } = await import("./session");
    const { ApiError } = await import("./api");
    const seen: (string | undefined)[] = [];
    const result = await withFreshToken(async (token) => {
      seen.push(token);
      if (seen.length === 1) throw new ApiError(401, "token_expired", "expired");
      return "bought";
    });
    expect(result).toBe("bought");
    expect(seen).toEqual(["access-token", "fresh-token"]);
    expect(fetch.mock.calls[0][0]).toContain("/auth/refresh");
  });

  it("does not retry anything but an expired token", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession()));
    const { withFreshToken } = await import("./session");
    const { ApiError } = await import("./api");
    let calls = 0;
    await expect(
      withFreshToken(async () => {
        calls += 1;
        throw new ApiError(409, "short", "short");
      }),
    ).rejects.toMatchObject({ code: "short" });
    expect(calls).toBe(1);
  });
});
