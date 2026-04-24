import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "../db/client";
import { activities, tasks } from "../db/schema";
import { TaskStatus } from "@ontrack/shared";
import { z } from "zod";

const CreateTaskSchema = z.object({
  projectId: z.string(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  status: TaskStatus.default("backlog"),
  estimateHours: z.number().nullable().optional(),
  assignee: z.string().nullable().optional(),
});

const UpdateTaskSchema = z.object({
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  status: TaskStatus.optional(),
  estimateHours: z.number().nullable().optional(),
  actualHours: z.number().nullable().optional(),
  assignee: z.string().nullable().optional(),
  startedAt: z.string().datetime().nullable().optional(),
  completedAt: z.string().datetime().nullable().optional(),
});

export const tasksRoute = new Hono()
  .post("/", async (c) => {
    const body = await c.req.json();
    const parsed = CreateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "invalid_payload", issues: parsed.error.issues }, 400);
    }

    const now = new Date().toISOString();
    const id = nanoid();
    await db.insert(tasks).values({
      id,
      projectId: parsed.data.projectId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      status: parsed.data.status,
      estimateHours: parsed.data.estimateHours ?? null,
      actualHours: null,
      assignee: parsed.data.assignee ?? null,
      startedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    return c.json({ id }, 201);
  })
  .patch("/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.json();
    const parsed = UpdateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "invalid_payload", issues: parsed.error.issues }, 400);
    }

    const [row] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    if (!row) return c.json({ error: "not_found" }, 404);

    const now = new Date().toISOString();
    await db
      .update(tasks)
      .set({ ...parsed.data, updatedAt: now })
      .where(eq(tasks.id, id));

    const newStatus = parsed.data.status;
    if (newStatus !== undefined && newStatus !== row.status) {
      await db.insert(activities).values({
        id: nanoid(),
        projectId: row.projectId,
        taskId: row.id,
        kind: "task_status_change",
        actor: row.assignee ?? "web-ui",
        occurredAt: now,
        ref: row.id,
        summary: `"${row.title}": ${row.status} → ${newStatus}`,
        payload: { from: row.status, to: newStatus },
      });
    }

    return c.json({ ok: true });
  });
