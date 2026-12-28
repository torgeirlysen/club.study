import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PaperTalk } from "@/features/talks/api";

const result = vi.hoisted(() => ({
  data: [] as unknown[] | null,
  error: null as unknown,
  eq: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: (...args: unknown[]) => {
          result.eq(...args);
          return { order: () => Promise.resolve(result) };
        },
      }),
    }),
  },
}));

import { formatTalkDate, toTalkArxivId } from "@/features/talks/api";
import { PaperTalks } from "@/features/talks/PaperTalks";

function talk(id: string, values: Partial<PaperTalk> = {}): PaperTalk {
  return {
    id,
    arxiv_id: "2001.00001",
    title: `Talk ${id}`,
    speaker: "Ana Pop",
    event: null,
    talk_date: "2026-05-06",
    talk_url: "https://example.org/talk",
    recording_url: null,
    basis: "linked",
    synced_at: "2026-12-27T00:00:00Z",
    ...values,
  };
}

function renderTalks(arxivId: string | null = "2001.00001") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PaperTalks arxivId={arxivId} />
    </QueryClientProvider>,
  );
}

describe("PaperTalks", () => {
  beforeEach(() => {
    result.data = [];
    result.error = null;
    result.eq.mockClear();
  });

  it("puts recorded talks first and links the recording", async () => {
    result.data = [
      talk("listed"),
      talk("recorded", { recording_url: "https://example.org/video" }),
    ];
    renderTalks();

    const items = await screen.findAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Talk recorded");
    expect(screen.getByRole("link", { name: "Watch" })).toHaveAttribute(
      "href",
      "https://example.org/video",
    );
    expect(screen.queryByText(/matched to this paper/)).toBeNull();
  });

  it("says when talks were matched automatically, and expands long lists", async () => {
    result.data = ["1", "2", "3", "4"].map((id) =>
      talk(id, { basis: "matched" }),
    );
    renderTalks();

    expect(await screen.findAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText(/may be wrong/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all 4 talks" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("shows a talk given several times once, with every date", async () => {
    result.data = [
      talk("1", { title: "On X", event: "Knot Seminar" }),
      talk("2", {
        title: "On x.",
        talk_date: "2025-03",
        event: "Knot Days",
        recording_url: "https://example.org/video",
      }),
      talk("3", { title: "On X", talk_date: null, talk_url: "javascript:x" }),
      talk("4", { title: "On X", speaker: "Bo Li" }),
    ];
    renderTalks();

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    // The recorded occasion leads, so its Watch button stays visible.
    expect(items[0]).toHaveTextContent(
      "Ana Pop · Mar 2025 · Knot DaysAlso: May 6, 2026, Knot Seminar · Date unknown",
    );
    expect(screen.getByRole("link", { name: "May 6, 2026, Knot Seminar" })).toHaveAttribute(
      "href",
      "https://example.org/talk",
    );
    expect(items[1]).toHaveTextContent("Bo Li");
  });

  it("marks announced talks", async () => {
    result.data = [talk("1", { talk_date: "2999-01-02" })];
    renderTalks();
    expect(await screen.findByRole("listitem")).toHaveTextContent(
      "Upcoming, Jan 2, 2999",
    );
  });

  it("renders nothing without talks, without an arXiv id, or on failure", async () => {
    const { container } = renderTalks();
    await waitFor(() => expect(result.eq).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();

    result.eq.mockClear();
    expect(renderTalks(null).container).toBeEmptyDOMElement();
    expect(result.eq).not.toHaveBeenCalled();

    result.error = new Error("missing table");
    result.data = null;
    const failed = renderTalks("2001.00002");
    await waitFor(() => expect(result.eq).toHaveBeenCalled());
    expect(failed.container).toBeEmptyDOMElement();
  });

  it("never links unsafe addresses", async () => {
    result.data = [
      talk("1", { talk_url: "javascript:alert(1)", recording_url: "data:x" }),
    ];
    renderTalks();
    await screen.findByRole("listitem");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("handles old arXiv ids and partial dates", () => {
    expect(toTalkArxivId("math.AG/0601001")).toBe("math/0601001");
    expect(toTalkArxivId("cond-mat/0601001")).toBe("cond-mat/0601001");
    expect(toTalkArxivId("2001.00001")).toBe("2001.00001");
    expect(formatTalkDate("2026-05-06")).toBe("May 6, 2026");
    expect(formatTalkDate("2026-05")).toBe("May 2026");
    expect(formatTalkDate("2026")).toBe("2026");
    expect(formatTalkDate(null)).toBe("Date unknown");
  });
});
