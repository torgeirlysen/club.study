import { Link } from "@tanstack/react-router";

import type { ArxivAuthor } from "@/features/talks/api";

const SHOWN_AUTHORS = 6;

/** Names link to a profile where there is one, and otherwise search. */
export function AuthorNames({
  authors,
  hasMore = false,
  showAll = false,
  onSearch,
}: {
  authors: ArxivAuthor[];
  hasMore?: boolean;
  showAll?: boolean;
  onSearch?: (name: string) => void;
}) {
  const shown = showAll ? authors : authors.slice(0, SHOWN_AUTHORS);

  return (
    <span className="flex flex-wrap gap-x-3">
      {shown.map((author, index) =>
        author.id ? (
          <Link
            key={index}
            to="/app/researchers/$researcherId"
            params={{ researcherId: author.id }}
            className="relative text-foreground/80 underline decoration-muted-foreground/40 underline-offset-4 hover:text-foreground hover:decoration-foreground"
          >
            {author.name}
          </Link>
        ) : onSearch ? (
          <button
            key={index}
            type="button"
            className="relative hover:text-foreground hover:underline"
            onClick={() => onSearch(author.name)}
          >
            {author.name}
          </button>
        ) : (
          <span key={index}>{author.name}</span>
        ),
      )}
      {hasMore || authors.length > shown.length ? (
        <span>and others</span>
      ) : null}
    </span>
  );
}
