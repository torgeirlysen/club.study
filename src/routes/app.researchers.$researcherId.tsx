import { createFileRoute } from "@tanstack/react-router";

import { ResearcherPage } from "@/features/researchers/ResearcherPage";

export const Route = createFileRoute("/app/researchers/$researcherId")({
  component: ResearcherRoute,
});

function ResearcherRoute() {
  const { researcherId } = Route.useParams();
  // Keyed so that filters reset when moving from one person to another.
  return <ResearcherPage key={researcherId} researcherId={researcherId} />;
}
