import { z } from "zod";

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  plannedStartDate: z.string().datetime(),
  plannedEndDate: z.string().datetime(),
  createdAt: z.string().datetime(),
});
export type Project = z.infer<typeof ProjectSchema>;
