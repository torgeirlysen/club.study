import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/features/auth/queries";
import {
  claimResearcher,
  linkOrcid,
  orcidProvider,
  removeClaim,
  type ResearcherClaim,
} from "@/features/researchers/api";
import { linkedOrcidQueryOptions } from "@/features/researchers/queries";
import { buildAuthCallbackUrl } from "@/lib/appUrl";
import { queryKeys } from "@/lib/queryKeys";
import { toUserMessage } from "@/lib/user-facing-error";

export function ClaimPanel({
  researcherId,
  claims,
}: {
  researcherId: string;
  claims: ResearcherClaim[];
}) {
  const queryClient = useQueryClient();
  const userId = useCurrentUser().data?.id ?? "";
  const mine = claims.find((claim) => claim.user_id === userId);
  const linked = useQuery({
    ...linkedOrcidQueryOptions(userId),
    enabled: Boolean(userId && orcidProvider && !mine),
  });
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.researchers.claims(researcherId),
    });
  const act = useMutation({
    mutationFn: async (action: "connect" | "claim" | "remove") => {
      if (action === "connect") {
        await linkOrcid(
          buildAuthCallbackUrl(`/app/researchers/${researcherId}`),
        );
      } else if (action === "claim") {
        await claimResearcher(researcherId);
        await refresh();
      } else {
        await removeClaim(userId);
        await refresh();
      }
    },
    onError: (error) =>
      toast.error(
        toUserMessage(error, "profile", "That did not work. Please try again."),
      ),
  });

  if (mine) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-md border p-3">
        <p className="min-w-0 flex-1 basis-56 text-sm">
          This is your profile, verified through ORCID.
        </p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={act.isPending}
          onClick={() => act.mutate("remove")}
        >
          Remove claim
        </Button>
      </div>
    );
  }

  if (!orcidProvider || linked.data === undefined) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border p-3">
      <p className="min-w-0 flex-1 basis-56 text-sm">
        Is this you?{" "}
        <span className="text-muted-foreground">
          {linked.data
            ? "We check your ORCID against the papers arXiv lists for you. Members will see that this profile is yours."
            : "Connect the ORCID iD that is linked to your arXiv account."}
        </span>
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={act.isPending}
        onClick={() => act.mutate(linked.data ? "claim" : "connect")}
      >
        {linked.data ? "Claim profile" : "Connect ORCID"}
      </Button>
    </div>
  );
}
