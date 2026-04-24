import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import { db } from "../db/client";
import { projects, tasks, timelineSnapshots } from "../db/schema";
import { recomputeTimeline } from "../engine/timeline";

export const projectsRoute = new Hono()
  .get("/", async (c) => {
    const all = await db.select().from(projects);
    return c.json(all);
  })
  .get("/:id", async (c) => {
    const id = c.req.param("id");
    const [project] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    if (!project) return c.json({ error: "not_found" }, 404);

    const projectTasks = await db.select().from(tasks).where(eq(tasks.projectId, id));
    const [latestSnapshot] = await db
      .select()
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.projectId, id))
      .orderBy(desc(timelineSnapshots.computedAt))
      .limit(1);

    return c.json({ project, tasks: projectTasks, snapshot: latestSnapshot ?? null });
  })
  .post("/:id/recompute", async (c) => {
    const id = c.req.param("id");
    try {
      const snapshot = await recomputeTimeline(id);
      return c.json(snapshot);
    } catch (err) {
      console.error("[recompute]", err);
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: "recompute_failed", message }, 500);
    }
  })
  .get("/:id/snapshots", async (c) => {
    const id = c.req.param("id");
    const snapshots = await db
      .select()
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.projectId, id))
      .orderBy(desc(timelineSnapshots.computedAt))
      .limit(50);
    return c.json(snapshots);
  });
