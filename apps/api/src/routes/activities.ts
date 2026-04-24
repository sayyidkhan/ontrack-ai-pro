import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "../db/client";
import { activities } from "../db/schema";
import { ActivityIngestSchema } from "@ontrack/shared";

export const activitiesRoute = new Hono()
  .get("/", async (c) => {
    const projectId = c.req.query("projectId");
    const limit = Number(c.req.query("limit") ?? "50");

    const rows = projectId
      ? await db
          .select()
          .from(activities)
          .where(eq(activities.projectId, projectId))
          .orderBy(desc(activities.occurredAt))
          .limit(limit)
      : await db.select().from(activities).orderBy(desc(activities.occurredAt)).limit(limit);

    return c.json(rows);
  })
  .post("/", async (c) => {
    const body = await c.req.json();
    const parsed = ActivityIngestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "invalid_payload", issues: parsed.error.issues }, 400);
    }

    const id = nanoid();
    await db.insert(activities).values({
      id,
      projectId: parsed.data.projectId,
      taskId: parsed.data.taskId,
      kind: parsed.data.kind,
      actor: parsed.data.actor,
      occurredAt: parsed.data.occurredAt,
      ref: parsed.data.ref,
      summary: parsed.data.summary,
      payload: parsed.data.payload,
    });

    return c.json({ id }, 201);
  });
