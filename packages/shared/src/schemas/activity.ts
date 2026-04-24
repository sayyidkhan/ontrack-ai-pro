import { z } from "zod";

export const ActivityKind = z.enum([
  "git_commit",
  "git_pr_opened",
  "git_pr_merged",
  "file_edit",
  "task_status_change",
  "manual_note",
]);
export type ActivityKind = z.infer<typeof ActivityKind>;

export const ActivitySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  kind: ActivityKind,
  actor: z.string().describe("Username or email of who performed the action"),
  occurredAt: z.string().datetime().describe("ISO timestamp"),
  ref: z.string().nullable().describe("Commit SHA, PR number, file path, etc."),
  summary: z.string().describe("Short human-readable summary"),
  payload: z.record(z.string(), z.unknown()).describe("Raw structured payload"),
  taskId: z.string().nullable().describe("Linked task if attributable"),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const ActivityIngestSchema = ActivitySchema.omit({ id: true });
export type ActivityIngest = z.infer<typeof ActivityIngestSchema>;
