import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  pages: [] as unknown[][],
  error: null as unknown,
  call: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ params, children }: { params: object; children: ReactNode }) => (
    <a href={`/to/${Object.values(params)[0]}`}>{children}</a>
  ),
}));
vi.mock("@/lib/supabase/client", () => {
  const query: Record<string, unknown> = {};
  for (const name of ["select", "order", "textSearch", "contains", "gt"]) {
    query[name] = (...args: unknown[]) => {
      db.call(name, ...args);
      return query;
    };
  }
  query.range = (from: number, to: number) => {
    db.call("range", from, to);
    return Promise.resolve({
      data: db.error ? null : (db.pages[from / 25] ?? []),
      error: db.error,
    });
  };
  return { supabase: { from: () => query } };
});

import { ArxivFeed } from "@/features/dashboard/components/ArxivFeed";
import type { ArxivFeedFilters } from "@/features/talks/api";

function paper(id: string, values: object = {}) {
  return {
    arxiv_id: id,
    title: `Paper ${id}`,
    authors: ["Ana Müller", "Bo Li"],
    author_ids: ["ana-muller", null],
    abstract: "We study X.",
    categories: ["math.NT"],
    recorded_count: 0,
    listed_count: 0,
    paper_talks: [],
    ...values,
  };
}

const onSearch = vi.fn();
const onShowAll = vi.fn();

function renderFeed(
  filters: Partial<ArxivFeedFilters> = {},
  density: "comfortable" | "compact" = "comfortable",
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ArxivFeed
        filters={{ search: "", subject: null, talks: "any", ...filters }}
        density={density}
        onSearch={onSearch}
        onShowAll={onShowAll}
      />
    </QueryClientProvider>,
  );
}

function firstOrder() {
  return db.call.mock.calls.find(([name]) => name === "order")?.[1];
}

describe("ArxivFeed", () => {
  beforeEach(() => {
    db.pages = [[paper("2612.00001")]];
    db.error = null;
    vi.clearAllMocks();
  });

  it("lists every paper newest first when nothing is filtered", async () => {
    renderFeed();
    expect(await screen.findByText("Dec 2026")).toBeInTheDocument();
    expect(firstOrder()).toBe("submission_order");
    expect(db.call).not.toHaveBeenCalledWith("gt", "talk_count", 0);
    expect(screen.queryByText(/talk/)).toBeNull();
  });

  it("opens papers in the app and shows the abstract like club papers", async () => {
    renderFeed();
    expect(
      await screen.findByRole("link", { name: "Paper 2612.00001" }),
    ).toHaveAttribute("href", "/to/2612.00001");
    expect(screen.getByText("We study X.")).toBeInTheDocument();
  });

  it("links people with a profile and searches for the others", async () => {
    renderFeed();
    expect(
      await screen.findByRole("link", { name: "Ana Müller" }),
    ).toHaveAttribute("href", "/to/ana-muller");
    fireEvent.click(screen.getByRole("button", { name: "Bo Li" }));
    expect(onSearch).toHaveBeenCalledWith("Bo Li");
  });

  it("puts the latest talk first when filtering by talks", async () => {
    const talk = { title: "T", speaker: "S", event: null, talk_date: "2026-05-06", talk_url: "https://e.org/t", recording_url: null };
    db.pages = [
      [
        paper("2612.00001", { recorded_count: 1, listed_count: 2, paper_talks: [talk] }),
        paper("2612.00002", { paper_talks: [{ ...talk, talk_date: "2999-01-02" }] }),
      ],
    ];
    renderFeed({ talks: "recorded", subject: "math.NT" });
    expect(
      await screen.findByText("Presented 3 times, 1 recorded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Talk announced")).toBeInTheDocument();
    expect(firstOrder()).toBe("latest_talk");
    expect(db.call).toHaveBeenCalledWith("gt", "recorded_count", 0);
    expect(db.call).toHaveBeenCalledWith("contains", "categories", ["math.NT"]);
  });

  it.each(["comfortable", "compact"] as const)(
    "links the recording in %s rows",
    async (density) => {
      const talk = { title: "T", speaker: "S", talk_date: "2026-05-06", talk_url: "https://e.org/t" };
      db.pages = [
        [
          paper("2612.00001", {
            recorded_count: 1,
            paper_talks: [
              { ...talk, recording_url: null },
              { ...talk, recording_url: "https://e.org/video" },
            ],
          }),
        ],
      ];
      renderFeed({ talks: "recorded" }, density);
      expect(await screen.findByRole("link", { name: "Watch" })).toHaveAttribute(
        "href",
        "https://e.org/video",
      );
    },
  );

  it("ignores accents and never passes search operators through", async () => {
    renderFeed({ search: "Müller | !b:* <-> (c" });
    await waitFor(() =>
      expect(db.call).toHaveBeenCalledWith(
        "textSearch",
        "search",
        "muller & b & c:*",
        { config: "simple" },
      ),
    );
  });

  it("loads the next page only when the first is full", async () => {
    db.pages = [
      Array.from({ length: 25 }, (_, index) => paper(`2601.${10000 + index}`)),
      [paper("2512.00001")],
    ];
    renderFeed();
    fireEvent.click(await screen.findByRole("button", { name: "Show more" }));

    expect(await screen.findByText("Paper 2512.00001")).toBeInTheDocument();
    expect(db.call).toHaveBeenCalledWith("range", 25, 49);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("offers all papers when none with a talk match", async () => {
    db.pages = [];
    renderFeed({ talks: "given", search: "x" });
    fireEvent.click(
      await screen.findByRole("button", { name: "Show all papers" }),
    );
    expect(onShowAll).toHaveBeenCalled();
  });

  it("shows empty and failed states", async () => {
    db.pages = [];
    const { unmount } = renderFeed();
    expect(
      await screen.findByText("No papers have been added yet."),
    ).toBeInTheDocument();
    unmount();

    db.error = new Error("missing table");
    renderFeed();
    expect(
      await screen.findByText(/Could not load papers/),
    ).toBeInTheDocument();
  });
});
