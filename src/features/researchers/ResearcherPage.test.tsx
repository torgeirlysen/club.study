import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  orcidProvider: "custom:orcid" as string | null,
  getResearcher: vi.fn(),
  listResearcherClaims: vi.fn(),
  hasLinkedOrcid: vi.fn(),
  linkOrcid: vi.fn(),
  claimResearcher: vi.fn(),
  removeClaim: vi.fn(),
}));

vi.mock("@/features/researchers/api", () => api);
vi.mock("@/features/auth/queries", () => ({
  useCurrentUser: () => ({ data: { id: "me" } }),
}));
vi.mock("@/lib/supabase/client", () => ({ supabase: {} }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/x">{children}</a>,
}));

import { ResearcherPage } from "@/features/researchers/ResearcherPage";

const talk = {
  title: "On X",
  speaker: "Ana Pop",
  event: null,
  talk_date: "2026-05-06",
  talk_url: "https://example.org/talk",
  recording_url: null,
};
const base = { authors: [{ name: "Ana Pop", id: "ana-pop" }], more_authors: false };
const person = {
  id: "ana-pop",
  name: "Ana Pop",
  paper_count: 3,
  presented_count: 1,
  recorded_count: 0,
  papers: [
    { ...base, arxiv_id: "2605.00001", title: "Presented", listed: 1, recorded: 0, talks: [talk] },
    { ...base, arxiv_id: "2604.00001", title: "Quiet" },
    { ...base, arxiv_id: "2603.00001", title: "Shared", coauthor_talks: [talk] },
  ],
  other_talks: [{ ...talk, title: "Unwritten work" }],
};
const claim = {
  user_id: "other",
  researcher_id: "ana-pop",
  orcid: "0000-0001-2345-6789",
  arxiv_ids: ["2604.00001"],
  verified_at: "2026-12-28T00:00:00Z",
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ResearcherPage researcherId="ana-pop" />
    </QueryClientProvider>,
  );
}

describe("ResearcherPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getResearcher.mockResolvedValue(person);
    api.listResearcherClaims.mockResolvedValue([]);
    api.hasLinkedOrcid.mockResolvedValue(false);
  });

  it("shows papers with and without talks, and talks without a paper", async () => {
    renderPage();
    expect(await screen.findByText("Presented once")).toBeInTheDocument();
    expect(screen.getByText(/No talk found/)).toBeInTheDocument();
    expect(screen.getByText(/Talk by a coauthor/)).toBeInTheDocument();
    expect(screen.getByText("Unwritten work")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Verified" })).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "With talks" }));
    expect(screen.queryByText("Quiet")).toBeNull();
    expect(screen.queryByText("Shared")).toBeNull();
  });

  it("offers ORCID first and the claim once it is connected", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Connect ORCID" }));
    await waitFor(() =>
      expect(api.linkOrcid).toHaveBeenCalledWith(
        expect.stringContaining(encodeURIComponent("/app/researchers/ana-pop")),
      ),
    );
    expect(api.claimResearcher).not.toHaveBeenCalled();
  });

  it("claims the profile and then shows it as owned", async () => {
    api.hasLinkedOrcid.mockResolvedValue(true);
    renderPage();
    const button = await screen.findByRole("button", { name: "Claim profile" });
    api.listResearcherClaims.mockResolvedValue([{ ...claim, user_id: "me" }]);
    fireEvent.click(button);
    expect(await screen.findByText(/This is your profile/)).toBeInTheDocument();
    expect(api.claimResearcher).toHaveBeenCalledWith("ana-pop");
  });

  it("filters to the papers arXiv confirms for the owner", async () => {
    api.listResearcherClaims.mockResolvedValue([claim]);
    renderPage();
    fireEvent.click(await screen.findByRole("radio", { name: "Verified" }));
    expect(screen.getByText("Quiet")).toBeInTheDocument();
    expect(screen.queryByText("Presented")).toBeNull();
  });

  it("says when there is no profile", async () => {
    api.getResearcher.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByText("No profile found")).toBeInTheDocument();
  });
});
