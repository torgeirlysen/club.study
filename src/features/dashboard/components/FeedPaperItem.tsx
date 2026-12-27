import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { KatexText } from "@/components/katex-text";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/ui/item";
import type { FeedDensity } from "@/features/dashboard/feed";
import type { DashboardFeedItem } from "@/features/schedule/api";
import { formatOptionalDateLabel } from "@/lib/dates/week";
import { cn } from "@/lib/utils";

export function FeedPaperItem({
  item,
  index,
  density,
}: {
  item: DashboardFeedItem;
  index: number;
  density: FeedDensity;
}) {
  const compact = density === "compact";

  return (
    <Item
      asChild
      size={compact ? "sm" : "default"}
      className={paperRowClassName(density)}
    >
      <Link
        to="/app/papers/$scheduleId"
        params={{ scheduleId: item.id }}
      >
        <PaperRowContent
          density={density}
          rail={[
            item.clubs?.name ?? "Club",
            formatScheduleDate(item.week_start),
          ]}
          index={index}
          title={item.papers?.title ?? "Untitled paper"}
          authors={
            item.papers?.authors.length
              ? formatAuthors(item.papers.authors)
              : null
          }
          abstract={item.papers?.abstract ?? null}
        />

        <ItemActions className="absolute right-3 top-1/2 -translate-y-1/2 md:right-4">
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 text-muted-foreground opacity-0 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
          />
        </ItemActions>
      </Link>
    </Item>
  );
}

export function paperRowClassName(density: FeedDensity) {
  return cn(
    "relative grid w-full min-w-0 gap-3 rounded-sm border-0 pr-10 hover:bg-accent/70 focus-visible:bg-accent/70 md:grid-cols-[10rem_minmax(0,1fr)] md:gap-6 md:pr-12",
    density === "compact" ? "py-3" : "py-5",
  );
}

export function PaperRowContent({
  density,
  index,
  rail,
  title,
  authors,
  abstract,
  children,
}: {
  density: FeedDensity;
  index: number;
  rail: string[];
  title: ReactNode;
  authors: ReactNode;
  abstract: string | null;
  children?: ReactNode;
}) {
  const compact = density === "compact";

  return (
    <>
      <ItemContent
        className={cn(
          "min-w-0 text-[11px] leading-5 text-muted-foreground",
          compact
            ? "flex-row flex-wrap items-center gap-x-3 gap-y-0 md:flex-col md:items-start md:gap-1"
            : "gap-1.5",
        )}
      >
        <span className="font-medium tabular-nums text-foreground/80">
          {String(index + 1).padStart(2, "0")}
        </span>
        {rail.map((line) => (
          <span key={line} className="line-clamp-2">
            {line}
          </span>
        ))}
      </ItemContent>

      <ItemContent className={cn("min-w-0", compact ? "gap-0.5" : "gap-2")}>
        <ItemTitle className="block w-full">
          <h3
            className={cn(
              "line-clamp-2 font-semibold text-foreground",
              compact
                ? "text-sm leading-6 md:text-base"
                : "text-lg leading-7 md:text-xl",
            )}
          >
            {title}
          </h3>
        </ItemTitle>
        {authors ? (
          <div
            className={cn(
              "line-clamp-2 text-muted-foreground",
              compact ? "text-xs leading-5" : "text-sm leading-6",
            )}
          >
            {authors}
          </div>
        ) : null}
        {!compact && abstract?.trim() ? (
          <KatexText
            text={abstract.trim().replace(/\s+/g, " ")}
            className="line-clamp-2 text-sm font-normal leading-6 text-pretty text-muted-foreground md:text-base md:leading-7"
          />
        ) : null}
        {children}
      </ItemContent>
    </>
  );
}

function formatScheduleDate(value: string | null) {
  if (!value) {
    return "Unscheduled";
  }

  return formatOptionalDateLabel(value);
}

function formatAuthors(authors: string[]) {
  const visibleAuthors = authors.slice(0, 4).join(", ");

  if (authors.length <= 4) {
    return visibleAuthors;
  }

  return `${visibleAuthors}, et al.`;
}
