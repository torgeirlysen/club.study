import {
  lookupArxivMetadata,
  type Paper,
} from "@/features/schedule/api";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type PaperTalk = Database["public"]["Tables"]["paper_talks"]["Row"];

/** What a talk row needs; researcher profiles store talks in this shape. */
export type TalkRow = Pick<
  PaperTalk,
  "title" | "speaker" | "event" | "talk_date" | "talk_url" | "recording_url"
>;

export type ArxivAuthor = { name: string; id?: string };

/** A paper as clubs and lists have it, minus what exists only once added. */
export type ArxivPaper = Pick<
  Paper,
  "title" | "authors" | "abstract" | "source_type"
> & {
  arxiv_id: string;
  abstract_url: string;
  pdf_url: string;
  /** Profile ids alongside authors; null where there is no profile. */
  author_ids: (string | null)[];
};

export type ArxivFeedPaper = ArxivPaper &
  Pick<
    Database["public"]["Tables"]["arxiv_feed"]["Row"],
    "categories" | "recorded_count" | "listed_count"
  > & { paper_talks: PaperTalk[] };

export type ArxivFeedFilters = {
  search: string;
  subject: string | null;
  talks: "any" | "given" | "recorded";
};

export const ARXIV_PAGE_SIZE = 25;

const paperColumns = "arxiv_id, title, authors, author_ids, abstract";

/** Match the stored search text: lowercase, accents removed, words only. */
export function normalizeTalkSearch(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/ø/gi, "o")
    .replace(/ł/gi, "l")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Newest papers first, or latest talk first when only talks are wanted. */
export async function listArxivFeed(
  { search, subject, talks }: ArxivFeedFilters,
  page: number,
) {
  let query = supabase
    .from("arxiv_feed")
    .select(
      `${paperColumns}, categories, recorded_count, listed_count, paper_talks(*)`,
    );

  const terms = normalizeTalkSearch(search);
  if (terms) {
    // Every word must appear; the last may be unfinished while typing.
    query = query.textSearch("search", `${terms.split(" ").join(" & ")}:*`, {
      config: "simple",
    });
  }
  if (subject) {
    query = query.contains("categories", [subject]);
  }
  if (talks !== "any") {
    query = query.gt("talk_count", 0);
    if (talks === "recorded") {
      query = query.gt("recorded_count", 0);
    }
    query = query.order("latest_talk", { ascending: false, nullsFirst: false });
  }

  const from = page * ARXIV_PAGE_SIZE;
  const { data, error } = await query
    .order("submission_order", { ascending: false })
    .order("arxiv_id")
    .order("talk_date", {
      referencedTable: "paper_talks",
      ascending: false,
      nullsFirst: false,
    })
    .range(from, from + ARXIV_PAGE_SIZE - 1);

  if (error) {
    throw error;
  }

  return ((data ?? []) as unknown as ArxivFeedPaper[]).map((paper) => ({
    ...toArxivPaper(paper),
    paper_talks: sortTalks(paper.paper_talks),
  }));
}

/** From the feed, or from arXiv itself for papers too old to be in it. */
export async function getArxivPaper(arxivId: string): Promise<ArxivPaper> {
  const { data, error } = await supabase
    .from("arxiv_feed")
    .select(paperColumns)
    .eq("arxiv_id", toTalkArxivId(arxivId))
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return toArxivPaper(data as unknown as ArxivPaper);
  }

  const metadata = await lookupArxivMetadata(arxivId);
  return toArxivPaper({ ...metadata, source_type: "arxiv", author_ids: [] });
}

function toArxivPaper<T extends { arxiv_id: string }>(paper: T) {
  return {
    ...paper,
    source_type: "arxiv" as const,
    abstract_url: `https://arxiv.org/abs/${paper.arxiv_id}`,
    pdf_url: `https://arxiv.org/pdf/${paper.arxiv_id}`,
  };
}

/** Names with their profile ids, for AuthorNames. */
export function paperAuthors(
  paper: Pick<ArxivPaper, "authors" | "author_ids">,
): ArxivAuthor[] {
  return paper.authors.map((name, index) => ({
    name,
    id: paper.author_ids[index] ?? undefined,
  }));
}

/** "Dec 2026" from an arXiv id, which starts with year and month. */
export function formatArxivMonth(arxivId: string) {
  const digits = /(\d{2})(\d{2})\.?\d+$/.exec(arxivId);
  if (!digits) {
    return "";
  }

  const year = Number(digits[1]);
  return formatTalkDate(
    `${year > 90 ? 1900 + year : 2000 + year}-${digits[2]}`,
  );
}

/** Old arXiv ids are stored without their subject class: math.AG/0601001. */
export function toTalkArxivId(arxivId: string) {
  return arxivId
    .toLowerCase()
    .replace(/^([a-z-]+)\.[a-z]{2}\//, "$1/");
}

export async function listPaperTalks(arxivId: string) {
  const { data, error } = await supabase
    .from("paper_talks")
    .select("*")
    .eq("arxiv_id", toTalkArxivId(arxivId))
    .order("talk_date", { ascending: false, nullsFirst: false });

  if (error) {
    throw error;
  }

  return sortTalks(data ?? []);
}

/** Recorded talks first; otherwise the given (newest first) order is kept. */
export function sortTalks<T extends TalkRow>(talks: T[]) {
  return [...talks].sort(
    (a, b) => Number(Boolean(b.recording_url)) - Number(Boolean(a.recording_url)),
  );
}

/** One entry per talk, however often it was given; the order is kept. */
export function groupRepeatedTalks<T extends TalkRow>(talks: T[]) {
  const groups = new Map<string, [T, ...T[]]>();
  for (const talk of talks) {
    const key = normalizeTalkSearch(`${talk.speaker} | ${talk.title}`);
    const group = groups.get(key);
    if (group) {
      group.push(talk);
    } else {
      groups.set(key, [talk]);
    }
  }
  return [...groups.values()];
}

export function formatTalkDate(value: string | null) {
  if (!value) {
    return "Date unknown";
  }

  const [year, month, day] = value.split("-").map(Number);
  if (!month) {
    return String(year);
  }

  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: day ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month - 1, day || 1)));
}
