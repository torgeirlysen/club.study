import type { ArxivAuthor, TalkRow } from "@/features/talks/api";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { SafeUserError } from "@/lib/user-facing-error";

export type ResearcherPaper = {
  arxiv_id: string;
  title: string;
  authors: ArxivAuthor[];
  more_authors: boolean;
  recorded?: number;
  listed?: number;
  /** Talks this person gave on the paper. */
  talks?: TalkRow[];
  coauthor_talks?: TalkRow[];
};

export type Researcher = Pick<
  Database["public"]["Tables"]["researchers"]["Row"],
  "id" | "name" | "paper_count" | "presented_count" | "recorded_count"
> & { papers: ResearcherPaper[]; other_talks: TalkRow[] };

export type ResearcherClaim =
  Database["public"]["Tables"]["researcher_claims"]["Row"];

/** Supabase Auth's name for ORCID, or null where it has not been set up. */
export const orcidProvider = parseOrcidProvider(
  import.meta.env.VITE_ORCID_PROVIDER,
);

export async function getResearcher(id: string) {
  const { data, error } = await supabase
    .from("researchers")
    .select(
      "id, name, papers, other_talks, paper_count, presented_count, recorded_count",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as unknown as Researcher | null;
}

export async function listResearcherClaims(id: string) {
  const { data, error } = await supabase
    .from("researcher_claims")
    .select("*")
    .eq("researcher_id", id)
    .order("verified_at");

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function hasLinkedOrcid() {
  const { data, error } = await supabase.auth.getUserIdentities();
  if (error) {
    throw error;
  }

  return data.identities.some(({ provider }) => provider === orcidProvider);
}

export async function linkOrcid(redirectTo: string) {
  if (!orcidProvider) {
    throw new Error("ORCID sign-in is not configured.");
  }

  const { error } = await supabase.auth.linkIdentity({
    provider: orcidProvider,
    options: { redirectTo },
  });
  if (error) {
    throw error;
  }
}

export async function claimResearcher(researcherId: string) {
  const { error } = await supabase.functions.invoke("claim-researcher", {
    body: { researcher_id: researcherId },
  });

  if (error) {
    throw new SafeUserError(
      (await claimErrorMessage(error)) ??
        "Could not claim this profile. Please try again.",
      { cause: error },
    );
  }
}

export async function removeClaim(userId: string) {
  const { error } = await supabase
    .from("researcher_claims")
    .delete()
    .eq("user_id", userId);
  if (error) {
    throw error;
  }
}

/** The function explains refusals in plain words, so show them as they are. */
async function claimErrorMessage(error: unknown) {
  const response = (error as { context?: unknown }).context;
  if (!(response instanceof Response) || response.status >= 500) {
    return null;
  }

  try {
    const body: unknown = await response.json();
    const message = (body as { error?: unknown } | null)?.error;
    return typeof message === "string" && message ? message : null;
  } catch {
    return null;
  }
}

function parseOrcidProvider(value: unknown) {
  return typeof value === "string" && value.startsWith("custom:")
    ? (value as `custom:${string}`)
    : null;
}
