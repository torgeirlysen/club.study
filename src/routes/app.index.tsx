import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DashboardPage } from "@/features/dashboard/DashboardPage";

const feedSearchSchema = z.object({
  view: z.enum(["active", "all", "recorded", "clubs"]).optional().catch(undefined),
  subject: z
    .string()
    .regex(/^math\.[A-Z]{2}$/)
    .optional()
    .catch(undefined),
  q: z.coerce.string().max(200).optional().catch(undefined),
});

export const Route = createFileRoute("/app/")({
  validateSearch: (search) => feedSearchSchema.parse(search),
  component: DashboardPage,
});
