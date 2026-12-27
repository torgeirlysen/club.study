import { useQuery } from "@tanstack/react-query";

import { TalkList } from "@/features/talks/TalkList";
import { paperTalksQueryOptions } from "@/features/talks/queries";

/** Extra context for a paper: renders nothing unless a talk was found. */
export function PaperTalks({ arxivId }: { arxivId: string | null }) {
  const talks = useQuery({
    ...paperTalksQueryOptions(arxivId ?? ""),
    enabled: Boolean(arxivId),
  });

  if (!talks.data?.length) {
    return null;
  }

  return (
    <section aria-labelledby="paper-talks-heading">
      <h3 id="paper-talks-heading" className="mb-2 text-sm font-medium">
        Talks by the author
      </h3>
      <TalkList talks={talks.data} />
      {talks.data.some((talk) => talk.basis === "matched") ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Some talks were matched to this paper automatically and may be wrong.
        </p>
      ) : null}
    </section>
  );
}
