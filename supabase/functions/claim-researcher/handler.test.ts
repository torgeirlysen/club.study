import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createClaimHandler,
  nameMatchesProfile,
  parseAuthorFeed,
  verifiedOrcid,
} from "./handler.ts";

const orcid = "0000-0001-2345-678X";
const store = {
  getUser: vi.fn(),
  consumeRateLimit: vi.fn(),
  getPaperIds: vi.fn(),
  saveClaim: vi.fn(),
};
const fetchAuthorFeed = vi.fn();
const reportError = vi.fn();
const handler = createClaimHandler({
  store,
  fetchAuthorFeed,
  reportError,
  allowedOrigins: new Set(["https://cosearch.club"]),
});

function feed(name: string, ...ids: string[]) {
  return {
    title: `${name}'s articles on arXiv`,
    entries: ids.map((id) => ({ id: `http://arxiv.org/abs/${id}` })),
  };
}

function claim(body: unknown = { researcher_id: "ana-muller" }, headers = {}) {
  return handler(
    new Request("https://x.supabase.co/functions/v1/claim-researcher", {
      method: "POST",
      headers: { authorization: "Bearer token", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

describe("claim-researcher", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    store.getUser.mockResolvedValue({ id: "user", orcid });
    store.consumeRateLimit.mockResolvedValue(true);
    store.getPaperIds.mockResolvedValue(["2001.00001", "math/0601001"]);
    store.saveClaim.mockResolvedValue(true);
    fetchAuthorFeed.mockResolvedValue(feed("Ana M. Müller", "2001.00001v3"));
  });

  it("saves a claim when arXiv's name and papers match", async () => {
    expect((await claim()).status).toBe(201);
    expect(fetchAuthorFeed).toHaveBeenCalledWith(orcid);
    expect(store.saveClaim).toHaveBeenCalledWith({
      userId: "user",
      researcherId: "ana-muller",
      orcid,
      arxivIds: ["2001.00001"],
    });
  });

  it.each([
    ["a coauthor of the same paper", feed("Bo Li", "2001.00001v1")],
    ["a namesake with other papers", feed("Ana Müller", "2002.00002v1")],
    ["an iD arXiv does not know", null],
    ["an author with no papers", feed("Ana Müller")],
  ])("refuses %s", async (_, result) => {
    fetchAuthorFeed.mockResolvedValue(result);
    expect((await claim()).status).toBe(403);
    expect(store.saveClaim).not.toHaveBeenCalled();
  });

  it("refuses without a session, an ORCID, a profile or quota", async () => {
    store.getUser.mockResolvedValueOnce(null);
    expect((await claim()).status).toBe(401);
    store.getUser.mockResolvedValueOnce({ id: "user", orcid: null });
    expect((await claim()).status).toBe(403);
    store.consumeRateLimit.mockResolvedValueOnce(false);
    expect((await claim()).status).toBe(429);
    store.getPaperIds.mockResolvedValueOnce(null);
    expect((await claim()).status).toBe(404);
    expect((await claim({ researcher_id: "a/b" })).status).toBe(400);
    expect((await claim(undefined, { origin: "https://evil.example" })).status).toBe(403);
    expect(store.saveClaim).not.toHaveBeenCalled();
  });

  it("reports a used ORCID, and hides internal errors", async () => {
    store.saveClaim.mockResolvedValueOnce(false);
    expect((await claim()).status).toBe(409);
    fetchAuthorFeed.mockRejectedValueOnce(new Error("secret detail"));
    const failed = await claim();
    expect(failed.status).toBe(500);
    expect(await failed.text()).not.toContain("secret detail");
  });

  it("trusts only the ORCID provider's identity", () => {
    const identity = (provider: string, sub: string) => ({
      provider,
      identity_data: { sub },
    });
    expect(verifiedOrcid([identity("google", orcid)], "custom:orcid")).toBeNull();
    expect(verifiedOrcid([identity("custom:orcid", orcid)], "custom:orcid")).toBe(orcid);
    expect(verifiedOrcid(undefined, "custom:orcid")).toBeNull();
  });

  it("reads old ids and compares names as the matching job does", () => {
    expect(
      parseAuthorFeed(feed("A B", "math.AG/0601001v2", "hep-lat/9809112v1"))
        ?.arxivIds,
    ).toEqual(["math/0601001", "hep-lat/9809112"]);
    expect(nameMatchesProfile("Ana Mueller", "ana-muller")).toBe(true);
    expect(nameMatchesProfile("John Alan Smith", "john-a-smith")).toBe(true);
    expect(nameMatchesProfile("John Brown Smith", "john-a-smith")).toBe(false);
    expect(nameMatchesProfile("J. Smith", "john-smith")).toBe(false);
  });
});
