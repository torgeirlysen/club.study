import { queryOptions } from "@tanstack/react-query";

import {
  getResearcher,
  hasLinkedOrcid,
  listResearcherClaims,
} from "@/features/researchers/api";
import { queryKeys } from "@/lib/queryKeys";

export function researcherQueryOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.researchers.detail(id),
    queryFn: () => getResearcher(id),
    staleTime: 60 * 60 * 1000,
  });
}

export function researcherClaimsQueryOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.researchers.claims(id),
    queryFn: () => listResearcherClaims(id),
  });
}

export function linkedOrcidQueryOptions(userId: string) {
  return queryOptions({
    queryKey: queryKeys.researchers.orcid(userId),
    queryFn: hasLinkedOrcid,
  });
}
