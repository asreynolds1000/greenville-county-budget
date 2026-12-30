import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import vercel from "../../vercel.json";
import storyGate from "../../server/storyGate.mjs";

const URL_ = "https://example.test/new-spending/";
const post = (password: string) =>
  storyGate(new Request(URL_, { method: "POST", body: new URLSearchParams({ password }) }));
const get = (cookie?: string) => storyGate(new Request(URL_, cookie ? { headers: { cookie } } : {}));
const passes = (response: Response) => response.headers.get("x-middleware-next") === "1";

describe("the password check on /new-spending/", () => {
  beforeEach(() => vi.stubEnv("NEW_SPENDING_PASSWORD", "Example-Pass-12"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("covers the page and its exported data files", () => {
    expect(vercel.proxy).toEqual({
      entrypoint: "server/storyGate.mjs",
      matcher: ["/new-spending", "/new-spending.:ext", "/new-spending/:path*"],
    });
  });

  it("asks for a password first", async () => {
    const response = await get();
    expect(passes(response)).toBe(false);
    expect(response.status).toBe(401);
    expect(await response.text()).toContain('type="password"');
  });

  it("opens with the right password, whatever its case or outer spaces", async () => {
    for (const password of ["Example-Pass-12", " example-pass-12 "]) {
      const response = await post(password);
      expect(response.status).toBe(303);
      const cookie = response.headers.get("set-cookie") ?? "";
      expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
      expect(cookie.toLowerCase()).not.toContain("example-pass");
      expect(passes(await get(cookie.split(";")[0]))).toBe(true);
    }
  });

  it("refuses a wrong or empty password and a made-up cookie", async () => {
    for (const password of ["wrong", ""]) {
      const response = await post(password);
      expect(response.status).toBe(401);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
    expect(passes(await get("new_spending_access=1"))).toBe(false);
  });

  it("refuses an old cookie after the password changes", async () => {
    const cookie = ((await post("Example-Pass-12")).headers.get("set-cookie") ?? "").split(";")[0];
    vi.stubEnv("NEW_SPENDING_PASSWORD", "another-one");
    expect(passes(await get(cookie))).toBe(false);
  });

  it("stays closed when no password is configured", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NEW_SPENDING_PASSWORD", " ");
    expect((await get()).status).toBe(503);
    expect((await post("")).status).toBe(503);
  });
});
