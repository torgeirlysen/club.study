import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { KatexText } from "@/components/katex-text";
import { QueryErrorNotice } from "@/components/query-error-notice";
import { Button } from "@/components/ui/button";
import { Item, ItemGroup } from "@/components/ui/item";
import {
  PaperRowContent,
  paperRowClassName,
} from "@/features/dashboard/components/FeedPaperItem";
import type { FeedDensity } from "@/features/dashboard/feed";
import { AuthorNames } from "@/features/researchers/AuthorNames";
import {
  formatArxivMonth,
  paperAuthors,
  type ArxivFeedFilters,
  type ArxivFeedPaper,
} from "@/features/talks/api";
import { arxivFeedQueryOptions } from "@/features/talks/queries";
import { TalkList, WatchLatest } from "@/features/talks/TalkList";
import { formatTalkCounts } from "@/features/talks/talkCounts";
import { cn } from "@/lib/utils";

export function ArxivFeed({
  filters,
  density,
  onSearch,
  onShowAll,
}: {
  filters: ArxivFeedFilters;
  density: FeedDensity;
  onSearch: (search: string) => void;
  onShowAll: () => void;
}) {
  const papers = useInfiniteQuery(arxivFeedQueryOptions(filters));
  const items = papers.data?.pages.flat() ?? [];

  if (papers.error && items.length === 0) {
    return (
      <QueryErrorNotice
        error={papers.error}
        fallbackMessage="Could not load papers. Please try again."
      />
    );
  }

  if (papers.isPending) {
    return <p className="text-sm text-muted-foreground">Loading papers...</p>;
  }

  if (items.length === 0 && filters.talks !== "any") {
    // Most papers have no known talk, so a search here often misses.
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          No papers with a known talk match.
        </p>
        <Button type="button" variant="outline" onClick={onShowAll}>
          Show all papers
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {filters.search || filters.subject
          ? "No papers match. Only recent papers and papers with a known talk are listed."
          : "No papers have been added yet."}
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <ItemGroup className="gap-2">
        {items.map((paper, index) => (
          <div key={paper.arxiv_id} role="listitem" className="min-w-0">
            <ArxivFeedItem
              paper={paper}
              index={index}
              density={density}
              onSearch={onSearch}
            />
          </div>
        ))}
      </ItemGroup>

      {papers.hasNextPage ? (
        <Button
          type="button"
          variant="outline"
          disabled={papers.isFetchingNextPage}
          onClick={() => void papers.fetchNextPage()}
        >
          {papers.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      ) : null}
    </div>
  );
}

function ArxivFeedItem({
  paper,
  index,
  density,
  onSearch,
}: {
  paper: ArxivFeedPaper;
  index: number;
  density: FeedDensity;
  onSearch: (search: string) => void;
}) {
  const compact = density === "compact";
  const counts = formatTalkCounts(paper.recorded_count, paper.listed_count);

  return (
    <Item
      size={compact ? "sm" : "default"}
      className={cn(paperRowClassName(density), "items-start")}
    >
      <PaperRowContent
        density={density}
        index={index}
        rail={[
          paper.categories[0] ?? "arXiv",
          formatArxivMonth(paper.arxiv_id),
        ]}
        title={
          // The link covers the row; names and talks sit above it.
          <Link
            to="/app/arxiv/$"
            params={{ _splat: paper.arxiv_id }}
            className="outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
          >
            <KatexText text={paper.title} />
          </Link>
        }
        authors={
          <AuthorNames
            authors={paperAuthors(paper)}
            onSearch={onSearch}
          />
        }
        abstract={paper.abstract}
      >
        {paper.paper_talks.length > 0 ? (
          <div className="relative space-y-3">
            {/* A talk that is only announced is listed but not counted. */}
            <p className="text-sm leading-6">{counts || "Talk announced"}</p>
            {compact ? (
              <WatchLatest talks={paper.paper_talks} />
            ) : (
              <TalkList talks={paper.paper_talks} />
            )}
          </div>
        ) : null}
      </PaperRowContent>
    </Item>
  );
}
