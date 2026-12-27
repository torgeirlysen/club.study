import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { clubsQueryOptions } from "@/features/clubs/queries";
import { FeedSection } from "@/features/dashboard/components/FeedSection";
import {
  getPastPaperState,
  type FeedDensity,
  type PastPaperFilter,
} from "@/features/dashboard/feed";
import { dashboardFeedQueryOptions } from "@/features/schedule/queries";
import { getCurrentWeekStart } from "@/lib/dates/week";

export function ClubFeed({
  userId,
  search,
  clubId,
  showPast,
  density,
}: {
  userId: string;
  search: string;
  clubId: string | null;
  showPast: boolean;
  density: FeedDensity;
}) {
  const [pastFilter, setPastFilter] = useState<PastPaperFilter>("all");
  const currentWeekStart = getCurrentWeekStart();
  const clubs = useQuery({
    ...clubsQueryOptions(userId),
    enabled: Boolean(userId),
  });
  const filters = useMemo(() => ({ clubId, search }), [clubId, search]);
  const upcoming = useQuery({
    ...dashboardFeedQueryOptions({
      userId,
      scope: "upcoming",
      currentWeekStart,
      filters,
    }),
    enabled: Boolean(userId),
  });
  const past = useQuery({
    ...dashboardFeedQueryOptions({
      userId,
      scope: "past",
      currentWeekStart,
      filters,
    }),
    enabled: showPast && Boolean(userId),
  });

  if (clubs.error) {
    throw clubs.error;
  }

  if (upcoming.error) {
    throw upcoming.error;
  }

  if (showPast && past.error) {
    throw past.error;
  }

  const visiblePastItems = (past.data ?? []).filter((item) => {
    if (pastFilter === "all") {
      return true;
    }

    return getPastPaperState(item.currentStatus) === pastFilter;
  });
  const hasActiveFilters = Boolean(filters.clubId || filters.search);

  return (
    <div className="space-y-8">
      {clubs.data?.length === 0 ? (
        <div className="rounded-sm bg-muted/30 px-4 py-4">
          <h2 className="text-sm font-medium text-foreground">No clubs yet</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Create a private club to schedule the first paper.
          </p>
        </div>
      ) : null}

      <FeedSection
        id="upcoming-papers"
        title="Upcoming"
        items={upcoming.data ?? []}
        density={density}
        isLoading={upcoming.isPending}
        emptyMessage={
          hasActiveFilters
            ? "No upcoming papers match the current filters."
            : "No upcoming papers are scheduled."
        }
      />

      {showPast ? (
        <FeedSection
          id="past-papers"
          title="Past"
          items={visiblePastItems}
          density={density}
          isLoading={past.isPending}
          emptyMessage={pastEmptyMessage(pastFilter, hasActiveFilters)}
          actions={
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={pastFilter}
              onValueChange={(value) => {
                if (
                  value === "all" ||
                  value === "read" ||
                  value === "missed"
                ) {
                  setPastFilter(value);
                }
              }}
              aria-label="Past paper status"
            >
              <ToggleGroupItem value="all">All</ToggleGroupItem>
              <ToggleGroupItem value="read">Read</ToggleGroupItem>
              <ToggleGroupItem value="missed">Missed</ToggleGroupItem>
            </ToggleGroup>
          }
        />
      ) : null}
    </div>
  );
}

function pastEmptyMessage(
  filter: PastPaperFilter,
  hasActiveFilters: boolean,
) {
  if (filter === "read") {
    return "No read papers match the current filters.";
  }

  if (filter === "missed") {
    return "No missed papers match the current filters.";
  }

  return hasActiveFilters
    ? "No past papers match the current filters."
    : "No past papers yet.";
}
