import { ChevronDownIcon, SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import type { Club } from "@/features/clubs/api";
import {
  mathSubjects,
  type FeedDensity,
  type FeedView,
} from "@/features/dashboard/feed";

export function FeedToolbar({
  search,
  onSearchChange,
  view,
  onViewChange,
  subject,
  onSubjectChange,
  clubs,
  selectedClubId,
  onClubChange,
  showPast,
  onShowPastChange,
  density,
  onDensityChange,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  view: FeedView;
  onViewChange: (view: FeedView) => void;
  subject: string | null;
  onSubjectChange: (subject: string | null) => void;
  clubs: Club[];
  selectedClubId: string | null;
  onClubChange: (clubId: string | null) => void;
  showPast: boolean;
  onShowPastChange: (showPast: boolean) => void;
  density: FeedDensity;
  onDensityChange: (density: FeedDensity) => void;
}) {
  const selectedClub = clubs.find((club) => club.id === selectedClubId);

  return (
    <div className="space-y-3">
      <div className="relative min-w-0">
        <Label htmlFor="feed-search" className="sr-only">
          Search papers
        </Label>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id="feed-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={
            view === "clubs"
              ? "Search titles and abstracts"
              : "Search titles and people"
          }
          className="bg-card/30 pl-9 shadow-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={view}
          onValueChange={(value) => {
            if (value) {
              onViewChange(value as FeedView);
            }
          }}
          aria-label="Show"
        >
          <ToggleGroupItem value="active">Active now</ToggleGroupItem>
          <ToggleGroupItem value="all">All</ToggleGroupItem>
          <ToggleGroupItem value="recorded">Recorded</ToggleGroupItem>
          <ToggleGroupItem value="clubs">Clubs</ToggleGroupItem>
        </ToggleGroup>

        {view === "clubs" ? (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Filter by club: ${selectedClub?.name ?? "All clubs"}`}
                  className="min-w-32 max-w-56 justify-between bg-transparent shadow-none"
                >
                  <span className="truncate">
                    {selectedClub?.name ?? "All clubs"}
                  </span>
                  <ChevronDownIcon aria-hidden="true" className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Filter by club</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={selectedClubId ?? "all"}
                  onValueChange={(value) =>
                    onClubChange(value === "all" ? null : value)
                  }
                >
                  <DropdownMenuRadioItem value="all">
                    All clubs
                  </DropdownMenuRadioItem>
                  {clubs.map((club) => (
                    <DropdownMenuRadioItem key={club.id} value={club.id}>
                      {club.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="flex h-8 items-center gap-2 rounded-md px-2">
              <Switch
                id="feed-show-past"
                size="sm"
                checked={showPast}
                onCheckedChange={onShowPastChange}
              />
              <Label htmlFor="feed-show-past" className="text-xs font-normal">
                Past
              </Label>
            </div>
          </>
        ) : (
          <SubjectMenu subject={subject} onSubjectChange={onSubjectChange} />
        )}

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={density}
          onValueChange={(value) => {
            if (value === "comfortable" || value === "compact") {
              onDensityChange(value);
            }
          }}
          aria-label="Feed density"
        >
          <ToggleGroupItem value="comfortable">
            Comfortable
          </ToggleGroupItem>
          <ToggleGroupItem value="compact">Compact</ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}

function SubjectMenu({
  subject,
  onSubjectChange,
}: {
  subject: string | null;
  onSubjectChange: (subject: string | null) => void;
}) {
  const label = subject ? (mathSubjects[subject] ?? subject) : "All subjects";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Filter by subject: ${label}`}
          className="min-w-32 max-w-56 justify-between bg-transparent shadow-none"
        >
          <span className="truncate">{label}</span>
          <ChevronDownIcon aria-hidden="true" className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-72 overflow-y-auto">
        <DropdownMenuLabel>Filter by subject</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={subject ?? "all"}
          onValueChange={(value) =>
            onSubjectChange(value === "all" ? null : value)
          }
        >
          <DropdownMenuRadioItem value="all">All subjects</DropdownMenuRadioItem>
          {Object.entries(mathSubjects).map(([id, name]) => (
            <DropdownMenuRadioItem key={id} value={id}>
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
