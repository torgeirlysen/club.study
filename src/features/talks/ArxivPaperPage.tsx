import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronDownIcon, ExternalLinkIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { KatexText } from "@/components/katex-text";
import { QueryErrorNotice } from "@/components/query-error-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser } from "@/features/auth/queries";
import { clubsQueryOptions } from "@/features/clubs/queries";
import { addPersonalArxivPaper } from "@/features/profile/api";
import { profileOverviewQueryOptions } from "@/features/profile/queries";
import { AuthorNames } from "@/features/researchers/AuthorNames";
import { scheduleArxivPaper } from "@/features/schedule/api";
import {
  formatArxivMonth,
  paperAuthors,
  toTalkArxivId,
} from "@/features/talks/api";
import { PaperTalks } from "@/features/talks/PaperTalks";
import { arxivPaperQueryOptions } from "@/features/talks/queries";
import { queryKeys } from "@/lib/queryKeys";
import { toUserMessage } from "@/lib/user-facing-error";

/** An arXiv paper before anyone has added it to a list or club. */
export function ArxivPaperPage({ arxivId }: { arxivId: string }) {
  const query = useQuery(arxivPaperQueryOptions(arxivId));
  const paper = query.data;

  if (query.error) {
    return (
      <QueryErrorNotice
        error={query.error}
        fallbackMessage="Could not load this paper. Please try again."
      />
    );
  }

  if (!paper) {
    return <p className="text-sm text-muted-foreground">Loading paper...</p>;
  }

  return (
    <section className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{paper.source_type}</Badge>
          <span className="text-sm text-muted-foreground">
            {formatArxivMonth(paper.arxiv_id)}
          </span>
        </div>
        <h2 className="text-2xl font-semibold leading-tight">
          <KatexText text={paper.title} />
        </h2>
        <p className="text-sm text-muted-foreground">
          <AuthorNames authors={paperAuthors(paper)} showAll />
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={paper.abstract_url} target="_blank" rel="noreferrer">
              <ExternalLinkIcon className="size-4" />
              Open on arXiv
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={paper.pdf_url} target="_blank" rel="noreferrer">
              <ExternalLinkIcon className="size-4" />
              Open in browser
            </a>
          </Button>
          <AddPaperActions arxivId={paper.arxiv_id} />
        </div>
      </div>

      {paper.abstract ? (
        <div>
          <h3 className="text-sm font-medium">Abstract</h3>
          <KatexText
            text={paper.abstract}
            className="mt-2 text-sm leading-6 text-muted-foreground"
          />
        </div>
      ) : null}

      <PaperTalks arxivId={paper.arxiv_id} />
    </section>
  );
}

/** Adding goes through the same import as the Add paper dialog. */
function AddPaperActions({ arxivId }: { arxivId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = useCurrentUser().data?.id ?? "";
  const overview = useQuery({
    ...profileOverviewQueryOptions(userId),
    enabled: Boolean(userId),
  });
  const clubs = useQuery({
    ...clubsQueryOptions(userId),
    enabled: Boolean(userId),
  });
  const mine = overview.data?.personalPapers.find(
    ({ papers }) => papers.arxiv_id && toTalkArxivId(papers.arxiv_id) === arxivId,
  );
  const addPersonal = useMutation({
    mutationFn: () => addPersonalArxivPaper({ arxiv_id: arxivId }, null),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile.root });
      toast.success("Paper added");
    },
    onError: (error) =>
      toast.error(
        toUserMessage(
          error,
          "add-personal-paper",
          "Could not add the paper to your profile.",
        ),
      ),
  });
  const addToClub = useMutation({
    mutationFn: (clubId: string) =>
      scheduleArxivPaper({
        clubId,
        deadline: null,
        metadata: { arxiv_id: arxivId },
      }),
    onSuccess: async (schedule) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile.root }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.schedule.list(schedule.club_id),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.schedule.dashboardRoot,
        }),
      ]);
      toast.success("Paper added to club");
      await navigate({
        to: "/app/papers/$scheduleId",
        params: { scheduleId: schedule.id },
      });
    },
    onError: (error) =>
      toast.error(
        toUserMessage(
          error,
          "schedule-paper",
          "Could not add the paper to this club.",
        ),
      ),
  });

  return (
    <>
      {mine ? (
        <Button asChild size="sm" variant="outline">
          <Link
            to="/app/personal-papers/$personalPaperId"
            params={{ personalPaperId: mine.id }}
          >
            In your papers
          </Link>
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          disabled={addPersonal.isPending || overview.isPending}
          onClick={() => addPersonal.mutate()}
        >
          <PlusIcon className="size-4" />
          Add to my papers
        </Button>
      )}
      {clubs.data?.length ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={addToClub.isPending}
            >
              Add to club
              <ChevronDownIcon aria-hidden="true" className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {clubs.data.map((club) => (
              <DropdownMenuItem
                key={club.id}
                onSelect={() => addToClub.mutate(club.id)}
              >
                {club.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </>
  );
}
