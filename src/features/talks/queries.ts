import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query";

import {
  ARXIV_PAGE_SIZE,
  getArxivPaper,
  listArxivFeed,
  listPaperTalks,
  type ArxivFeedFilters,
} from "@/features/talks/api";
import { queryKeys } from "@/lib/queryKeys";

export function paperTalksQueryOptions(arxivId: string) {
  return queryOptions({
    queryKey: queryKeys.talks.list(arxivId),
    queryFn: () => listPaperTalks(arxivId),
    staleTime: 60 * 60 * 1000,
  });
}

export function arxivFeedQueryOptions(filters: ArxivFeedFilters) {
  return infiniteQueryOptions({
    queryKey: queryKeys.talks.feed(filters),
    queryFn: ({ pageParam }) => listArxivFeed(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.length === ARXIV_PAGE_SIZE ? pages.length : undefined,
    placeholderData: keepPreviousData,
    staleTime: 60 * 60 * 1000,
  });
}

export function arxivPaperQueryOptions(arxivId: string) {
  return queryOptions({
    queryKey: queryKeys.talks.paper(arxivId),
    queryFn: () => getArxivPaper(arxivId),
    staleTime: 60 * 60 * 1000,
  });
}
