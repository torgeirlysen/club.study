/**
 * Lets a signed-in user claim a researcher profile.
 *
 * Proof has two halves. Supabase Auth has verified that the user controls an
 * ORCID iD, and arXiv publishes which papers belong to the account linked to
 * that iD. Names on ORCID are free text, so a matching name alone proves
 * nothing; and a shared paper alone would let someone claim a coauthor. Both
 * the name on arXiv and at least one paper must match the profile.
 */
export type ClaimStore = {
  /** The user behind an access token, with their verified ORCID iD if any. */
  getUser(token: string): Promise<{ id: string; orcid: string | null } | null>;
  consumeRateLimit(userId: string): Promise<boolean>;
  /** arXiv ids on a profile, or null if there is no such profile. */
  getPaperIds(researcherId: string): Promise<string[] | null>;
  /** False if another account already holds this ORCID iD. */
  saveClaim(claim: {
    userId: string;
    researcherId: string;
    orcid: string;
    arxivIds: string[];
  }): Promise<boolean>;
};

/** arXiv's JSON list for an ORCID iD, or null if arXiv has none. */
export type FetchAuthorFeed = (orcid: string) => Promise<unknown>;

const maxBodyLength = 1_024;

export function createClaimHandler({
  store,
  fetchAuthorFeed,
  allowedOrigins,
  reportError,
}: {
  store: ClaimStore;
  fetchAuthorFeed: FetchAuthorFeed;
  allowedOrigins: ReadonlySet<string>;
  reportError: (message: string, error: unknown) => void;
}) {
  return async (request: Request) => {
    const origin = request.headers.get("origin");
    const headers = corsHeaders(origin, allowedOrigins);
    const reply = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), {
        status,
        headers: {
          ...headers,
          "cache-control": "no-store",
          "content-type": "application/json; charset=utf-8",
          "x-content-type-options": "nosniff",
        },
      });

    if (origin && !allowedOrigins.has(origin)) {
      return reply(403, { error: "Origin not allowed." });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "POST") {
      return reply(405, { error: "Method not allowed." });
    }

    try {
      const token = /^Bearer\s+(\S{1,8192})$/i.exec(
        request.headers.get("authorization") ?? "",
      )?.[1];
      const user = token ? await store.getUser(token) : null;
      if (!user) {
        return reply(401, { error: "Sign in and try again." });
      }

      const researcherId = await readResearcherId(request);
      if (!researcherId) {
        return reply(400, { error: "Choose a profile to claim." });
      }
      if (!user.orcid) {
        return reply(403, { error: "Connect your ORCID first." });
      }
      if (!(await store.consumeRateLimit(user.id))) {
        return reply(429, {
          error: "Too many attempts. Try again in a few minutes.",
        });
      }

      const paperIds = await store.getPaperIds(researcherId);
      if (!paperIds) {
        return reply(404, { error: "That profile does not exist." });
      }

      const author = parseAuthorFeed(await fetchAuthorFeed(user.orcid));
      if (!author) {
        return reply(403, {
          error:
            "arXiv lists no papers for your ORCID. Link your ORCID in your arXiv account, then try again.",
        });
      }

      const onProfile = new Set(paperIds);
      if (
        !nameMatchesProfile(author.name, researcherId) ||
        !author.arxivIds.some((id) => onProfile.has(id))
      ) {
        return reply(403, {
          error:
            "The papers arXiv lists for your ORCID do not match this profile.",
        });
      }

      const saved = await store.saveClaim({
        userId: user.id,
        researcherId,
        orcid: user.orcid,
        arxivIds: author.arxivIds,
      });
      return saved
        ? reply(201, { researcher_id: researcherId })
        : reply(409, { error: "Another account already uses this ORCID." });
    } catch (error) {
      reportError("claim-researcher failed", error);
      return reply(500, { error: "Could not claim this profile." });
    }
  };
}

/** Only identity data set by the provider counts, never user metadata. */
export function verifiedOrcid(identities: unknown, provider: string) {
  if (!Array.isArray(identities)) {
    return null;
  }

  for (const identity of identities) {
    if (identity?.provider === provider) {
      const match = /(?:^|\/)(\d{4}-\d{4}-\d{4}-\d{3}[\dX])$/.exec(
        String(identity.identity_data?.sub ?? ""),
      );
      if (match?.[1]) {
        return match[1];
      }
    }
  }

  return null;
}

export function parseAuthorFeed(feed: unknown) {
  const { title, entries } = (feed ?? {}) as {
    title?: unknown;
    entries?: unknown;
  };
  const name = /^(.+)['’]s? articles on arXiv$/.exec(String(title ?? ""))?.[1];
  if (!name || !Array.isArray(entries)) {
    return null;
  }

  const ids = entries.flatMap((entry) => {
    const id =
      /\/abs\/([a-z-]+(?:\.[a-z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?$/i.exec(
        String(entry?.id ?? ""),
      )?.[1];
    // Old ids are stored without their subject class: math.AG/0601001.
    return id ? [id.toLowerCase().replace(/\.[a-z]{2}\//, "/")] : [];
  });

  return ids.length > 0 ? { name, arxivIds: [...new Set(ids)] } : null;
}

/** Profile ids are the words of a name: first name, any initial, surname. */
export function nameMatchesProfile(name: string, researcherId: string) {
  const words = nameWords(name);
  const wanted = nameWords(researcherId);
  return (
    wanted.length > 1 &&
    wanted.every((part) =>
      words.some((word) =>
        part.length === 1 ? word.startsWith(part) : word === part,
      ),
    )
  );
}

function nameWords(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/đ/g, "d")
    .replace(/ı/g, "i")
    // Müller and Mueller are the same name, as in the matching job.
    .replace(/(?<=[aou])e(?!u)/g, "")
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

async function readResearcherId(request: Request) {
  const text = await request.text();
  if (text.length > maxBodyLength) {
    return null;
  }

  try {
    const id = (JSON.parse(text) as { researcher_id?: unknown } | null)
      ?.researcher_id;
    return typeof id === "string" && /^[^\s/?#]{3,120}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function corsHeaders(
  origin: string | null,
  allowedOrigins: ReadonlySet<string>,
): Record<string, string> {
  return {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
    ...(origin && allowedOrigins.has(origin)
      ? { "Access-Control-Allow-Origin": origin }
      : {}),
  };
}
