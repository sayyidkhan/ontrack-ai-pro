import { z } from "zod";

export const TaskStatus = z.enum([
  "backlog",
  "in_progress",
  "blocked",
  "in_review",
  "done",
  "cancelled",
]);
export type TaskStatus = z.infer<typeof TaskStatus>;

export const TaskSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  status: TaskStatus,
  estimateHours: z.number().nullable(),
  actualHours: z.number().nullable(),
  assignee: z.string().nullable(),
  startedAt: z.string().datetime().nullable(),
  completedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Task = z.infer<typeof TaskSchema>;
