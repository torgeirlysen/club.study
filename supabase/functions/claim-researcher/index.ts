import { createClient } from "npm:@supabase/supabase-js@2.110.0";

import { createClaimHandler, verifiedOrcid } from "./handler.ts";

const orcidProvider = Deno.env.get("ORCID_PROVIDER") || "custom:orcid";
const requestTimeoutMs = 8_000;
const maxFeedBytes = 10_000_000;

const supabase = createClient(
  requiredEnvironment("SUPABASE_URL"),
  defaultApiKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: {
      fetch: (input: RequestInfo | URL, init: RequestInit = {}) =>
        fetch(input, {
          ...init,
          signal: AbortSignal.timeout(requestTimeoutMs),
        }),
    },
  },
);

Deno.serve(
  createClaimHandler({
    allowedOrigins: new Set([
      "https://cosearch.club",
      "http://127.0.0.1:5173",
      "http://localhost:5173",
      ...(Deno.env.get("ALLOWED_ORIGINS") ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ]),
    reportError: (message, error) => console.error(message, error),
    fetchAuthorFeed,
    store: {
      async getUser(token) {
        const { data, error } = await supabase.auth.getUser(token);
        return error || !data.user
          ? null
          : {
              id: data.user.id,
              orcid: verifiedOrcid(data.user.identities, orcidProvider),
            };
      },
      async consumeRateLimit(userId) {
        const { data, error } = await supabase.rpc("consume_arxiv_rate_limit", {
          p_user_id: userId,
        });
        if (error) {
          if (/rate limit|too many/i.test(error.message)) {
            return false;
          }
          throw error;
        }
        const result = Array.isArray(data) ? data[0] : data;
        return result === true || result?.allowed === true;
      },
      async getPaperIds(researcherId) {
        const { data, error } = await supabase
          .from("researchers")
          .select("papers")
          .eq("id", researcherId)
          .maybeSingle();
        if (error) {
          throw error;
        }
        return data
          ? data.papers.map((paper: { arxiv_id: string }) => paper.arxiv_id)
          : null;
      },
      async saveClaim({ userId, researcherId, orcid, arxivIds }) {
        const { error } = await supabase.from("researcher_claims").upsert({
          user_id: userId,
          researcher_id: researcherId,
          orcid,
          arxiv_ids: arxivIds,
          verified_at: new Date().toISOString(),
        });
        if (error && error.code !== "23505") {
          throw error;
        }
        return !error;
      },
    },
  }),
);

async function fetchAuthorFeed(orcid: string): Promise<unknown> {
  const response = await fetch(`https://arxiv.org/a/${orcid}.json`, {
    headers: {
      accept: "application/json",
      "user-agent": "club.study/1.0 (researcher profile claim)",
    },
    signal: AbortSignal.timeout(requestTimeoutMs),
  });
  if (response.status === 404) {
    await response.body?.cancel();
    return null;
  }
  if (!response.ok || !response.body) {
    throw new Error(`arXiv author list failed with ${response.status}.`);
  }

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxFeedBytes) {
      throw new Error("arXiv author list is unexpectedly large.");
    }
    chunks.push(chunk);
  }
  return JSON.parse(await new Blob(chunks as BlobPart[]).text());
}

function requiredEnvironment(name: string) {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`Missing server environment variable ${name}.`);
  }

  return value;
}

function defaultApiKey(mapName: string, legacyName: string) {
  const serializedKeys = Deno.env.get(mapName);
  if (!serializedKeys) {
    return requiredEnvironment(legacyName);
  }

  const key = (JSON.parse(serializedKeys) as Record<string, unknown>).default;
  if (typeof key !== "string" || !key) {
    throw new Error(`Missing default API key in ${mapName}.`);
  }

  return key;
}
