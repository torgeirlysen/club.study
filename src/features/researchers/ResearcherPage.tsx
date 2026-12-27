import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BadgeCheckIcon } from "lucide-react";
import { useState } from "react";

import { KatexText } from "@/components/katex-text";
import { Button } from "@/components/ui/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import type { ResearcherPaper } from "@/features/researchers/api";
import { AuthorNames } from "@/features/researchers/AuthorNames";
import { ClaimPanel } from "@/features/researchers/ClaimPanel";
import {
  researcherClaimsQueryOptions,
  researcherQueryOptions,
} from "@/features/researchers/queries";
import { formatArxivMonth, sortTalks } from "@/features/talks/api";
import { formatTalkCounts } from "@/features/talks/talkCounts";
import { TalkList } from "@/features/talks/TalkList";

const PAGE_SIZE = 25;

type PaperFilter = "all" | "talks" | "verified";

export function ResearcherPage({ researcherId }: { researcherId: string }) {
  const [filter, setFilter] = useState<PaperFilter>("all");
  const [shown, setShown] = useState(PAGE_SIZE);
  const researcher = useQuery(researcherQueryOptions(researcherId));
  const claims = useQuery(researcherClaimsQueryOptions(researcherId));

  if (researcher.error) {
    throw researcher.error;
  }

  if (researcher.isPending) {
    return <p className="text-sm text-muted-foreground">Loading profile...</p>;
  }

  if (!researcher.data) {
    return (
      <section className="mx-auto w-full max-w-5xl space-y-4">
        <h1 className="text-2xl font-semibold leading-tight">
          No profile found
        </h1>
        <p className="text-sm text-muted-foreground">
          Only people with at least one known talk have a profile.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/app">Back to Feed</Link>
        </Button>
      </section>
    );
  }

  const person = researcher.data;
  const verified = new Set(claims.data?.flatMap((claim) => claim.arxiv_ids));
  const papers = person.papers.filter(
    (paper) =>
      filter === "all" ||
      (filter === "talks" ? paper.talks : verified.has(paper.arxiv_id)),
  );

  return (
    <section className="mx-auto w-full max-w-5xl space-y-10">
      <header className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold leading-tight">
            {person.name}
          </h1>
          {claims.data?.map((claim) => (
            <p
              key={claim.user_id}
              className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground"
            >
              <span className="flex items-center gap-1.5 text-foreground">
                <BadgeCheckIcon aria-hidden="true" className="size-4" />
                Verified
              </span>
              <a
                href={`https://orcid.org/${claim.orcid}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-foreground hover:underline"
              >
                ORCID {claim.orcid}
              </a>
              <Link
                to="/app/profiles/$userId"
                params={{ userId: claim.user_id }}
                className="hover:text-foreground hover:underline"
              >
                Reading profile
              </Link>
            </p>
          ))}
          <p className="text-sm text-muted-foreground">
            <a
              href={`https://scholar.google.com/scholar?q=${encodeURIComponent(`author:"${person.name}"`)}`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground hover:underline"
            >
              Search on Google Scholar
            </a>
          </p>
        </div>

        <dl className="grid max-w-md grid-cols-3 gap-4">
          <Stat label="Papers" value={person.paper_count} />
          <Stat label="Gave a talk on" value={person.presented_count} />
          <Stat label="Recorded talks" value={person.recorded_count} />
        </dl>

        <ClaimPanel researcherId={person.id} claims={claims.data ?? []} />

        <p className="text-sm leading-6 text-muted-foreground">
          Math papers on arXiv under this name
          {verified.size > 0
            ? ". The verified ones are confirmed by arXiv"
            : ", so people who share the name can be mixed together"}
          . Many talks are missing, and some matches may be wrong.
        </p>
      </header>

      <section aria-labelledby="researcher-papers" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="researcher-papers" className="text-sm font-medium">
            Papers
          </h2>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={filter}
            onValueChange={(value) => {
              if (value) {
                setFilter(value as PaperFilter);
                setShown(PAGE_SIZE);
              }
            }}
            aria-label="Filter papers"
          >
            <ToggleGroupItem value="all">All</ToggleGroupItem>
            <ToggleGroupItem value="talks">With talks</ToggleGroupItem>
            {verified.size > 0 ? (
              <ToggleGroupItem value="verified">Verified</ToggleGroupItem>
            ) : null}
          </ToggleGroup>
        </div>
        {papers.length > 0 ? (
          <ul className="space-y-7">
            {papers.slice(0, shown).map((paper) => (
              <PaperItem
                key={paper.arxiv_id}
                paper={paper}
                personId={person.id}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {filter === "talks"
              ? "None of the known talks could be matched to a paper."
              : "No papers to show."}
          </p>
        )}
        {papers.length > shown ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setShown((count) => count + PAGE_SIZE)}
          >
            Show more
          </Button>
        ) : null}
      </section>

      {person.other_talks.length > 0 ? (
        <section aria-labelledby="researcher-other-talks" className="space-y-3">
          <h2 id="researcher-other-talks" className="text-sm font-medium">
            Talks not matched to a paper
          </h2>
          <TalkList talks={sortTalks(person.other_talks)} />
        </section>
      ) : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-xs leading-5 text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function PaperItem({
  paper,
  personId,
}: {
  paper: ResearcherPaper;
  personId: string;
}) {
  const counts = formatTalkCounts(paper.recorded ?? 0, paper.listed ?? 0);
  // Their own name would only link back to this page.
  const authors = paper.authors.map((author) =>
    author.id === personId ? { name: author.name } : author,
  );

  return (
    <li className="space-y-3">
      <div>
        <h3 className="font-semibold leading-7">
          <Link
            to="/app/arxiv/$"
            params={{ _splat: paper.arxiv_id }}
            className="hover:underline"
          >
            <KatexText text={paper.title} />
          </Link>
        </h3>
        <p className="text-sm leading-6 text-muted-foreground">
          <AuthorNames authors={authors} hasMore={paper.more_authors} />
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          {formatArxivMonth(paper.arxiv_id)} ·{" "}
          {counts ? (
            <span className="text-foreground">{counts}</span>
          ) : paper.coauthor_talks ? (
            "Talk by a coauthor"
          ) : (
            "No talk found"
          )}
        </p>
      </div>
      {paper.talks || paper.coauthor_talks ? (
        <TalkList
          talks={[
            ...sortTalks(paper.talks ?? []),
            ...sortTalks(paper.coauthor_talks ?? []),
          ]}
        />
      ) : null}
    </li>
  );
}
