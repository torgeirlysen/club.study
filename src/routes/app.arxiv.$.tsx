import { createFileRoute } from "@tanstack/react-router";

import { ArxivPaperPage } from "@/features/talks/ArxivPaperPage";

// A splat because old arXiv ids contain a slash: math/0601001.
export const Route = createFileRoute("/app/arxiv/$")({
  component: ArxivPaperRoute,
});

function ArxivPaperRoute() {
  const { _splat = "" } = Route.useParams();
  return <ArxivPaperPage arxivId={_splat} />;
}
