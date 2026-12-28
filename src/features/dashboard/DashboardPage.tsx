import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useState } from "react";

import { useCurrentUser } from "@/features/auth/queries";
import { clubsQueryOptions } from "@/features/clubs/queries";
import { ArxivFeed } from "@/features/dashboard/components/ArxivFeed";
import { ClubFeed } from "@/features/dashboard/components/ClubFeed";
import { FeedToolbar } from "@/features/dashboard/components/FeedToolbar";
import {
  normalizeFeedSearch,
  type FeedDensity,
  type FeedView,
} from "@/features/dashboard/feed";

const densityStorageKey = "club.study.feedDensity";
const route = getRouteApi("/app/");

const descriptions: Record<FeedView, string> = {
  active:
    "Papers people are presenting, latest talk first. Many talks are missing, and some matches may be wrong.",
  all: "New math papers on arXiv, with the talks their authors gave on them.",
  recorded: "Papers with a recorded talk by an author, latest talk first.",
  clubs: "Upcoming papers across your reading clubs.",
};

export function DashboardPage() {
  // Filters live in the URL so that Back from a profile or paper keeps them.
  const { view = "active", subject = null, q = "" } = route.useSearch();
  const navigate = route.useNavigate();
  const [search, setSearch] = useState(q);
  const deferredSearch = normalizeFeedSearch(useDeferredValue(search));
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [density, setDensity] = useState<FeedDensity>(getInitialDensity);
  const user = useCurrentUser();
  const userId = user.data?.id ?? "";
  const clubs = useQuery({
    ...clubsQueryOptions(userId),
    enabled: Boolean(userId) && view === "clubs",
  });

  useEffect(() => {
    window.localStorage.setItem(densityStorageKey, density);
  }, [density]);

  useEffect(() => {
    void navigate({
      search: (current) => ({ ...current, q: deferredSearch || undefined }),
      replace: true,
    });
  }, [deferredSearch, navigate]);

  if (user.error) {
    throw user.error;
  }

  if (!user.isPending && !user.data) {
    throw new Error("Feed route requires a signed-in user.");
  }

  return (
    <section className="mx-auto w-full max-w-5xl space-y-8">
      <header className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold leading-tight">Feed</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {descriptions[view]}
          </p>
        </div>

        <FeedToolbar
          search={search}
          onSearchChange={setSearch}
          view={view}
          onViewChange={(next) =>
            void navigate({
              search: (current) => ({
                ...current,
                view: next === "active" ? undefined : next,
              }),
            })
          }
          subject={subject}
          onSubjectChange={(next) =>
            void navigate({
              search: (current) => ({ ...current, subject: next ?? undefined }),
            })
          }
          clubs={clubs.data ?? []}
          selectedClubId={selectedClubId}
          onClubChange={setSelectedClubId}
          showPast={showPast}
          onShowPastChange={setShowPast}
          density={density}
          onDensityChange={setDensity}
        />
      </header>

      {view === "clubs" ? (
        <ClubFeed
          userId={userId}
          search={deferredSearch}
          clubId={selectedClubId}
          showPast={showPast}
          density={density}
        />
      ) : (
        <ArxivFeed
          filters={{
            search: deferredSearch,
            subject,
            talks:
              view === "all" ? "any" : view === "active" ? "given" : "recorded",
          }}
          density={density}
          onSearch={setSearch}
          onShowAll={() =>
            void navigate({
              search: (current) => ({ ...current, view: "all" }),
            })
          }
        />
      )}
    </section>
  );
}

function getInitialDensity(): FeedDensity {
  if (typeof window === "undefined") {
    return "comfortable";
  }

  const storedDensity = window.localStorage.getItem(densityStorageKey);
  return storedDensity === "compact" ? "compact" : "comfortable";
}
