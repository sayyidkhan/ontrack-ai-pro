import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "../db/client";
import { activities, projects, tasks, timelineSnapshots } from "../db/schema";
import { reasonAboutExecution } from "../ai/reason";
import { summariseActivities } from "../ai/summarise";
import type { TimelineSnapshot } from "@ontrack/shared";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function classify(daysOffPlan: number): "on_track" | "at_risk" | "off_track" {
  if (daysOffPlan <= 0.5) return "on_track";
  if (daysOffPlan <= 2) return "at_risk";
  return "off_track";
}

export async function recomputeTimeline(projectId: string): Promise<TimelineSnapshot> {
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  if (!project) throw new Error(`Project ${projectId} not found`);

  const allTasks = await db.select().from(tasks).where(eq(tasks.projectId, projectId));

  const recentActivities = await db
    .select()
    .from(activities)
    .where(eq(activities.projectId, projectId))
    .orderBy(desc(activities.occurredAt))
    .limit(100);

  const completed = allTasks.filter((t) => t.status === "done");
  const total = allTasks.length;
  const remaining = total - completed.length;

  const start = new Date(project.plannedStartDate).getTime();
  const now = Date.now();
  const elapsedDays = Math.max((now - start) / MS_PER_DAY, 0.1);

  const velocityTasksPerDay = completed.length / elapsedDays;

  const baselineTaskCount = 5;
  const scopeDelta = total - baselineTaskCount;

  let predictedEndMs: number;
  if (velocityTasksPerDay > 0) {
    const daysToFinish = remaining / velocityTasksPerDay;
    predictedEndMs = now + daysToFinish * MS_PER_DAY;
  } else {
    predictedEndMs = new Date(project.plannedEndDate).getTime() + 7 * MS_PER_DAY;
  }

  const plannedEndMs = new Date(project.plannedEndDate).getTime();
  const daysOffPlan = (predictedEndMs - plannedEndMs) / MS_PER_DAY;

  const activitySummary = await summariseActivities(recentActivities);

  const reasoning = await reasonAboutExecution({
    project: {
      name: project.name,
      plannedEndDate: project.plannedEndDate,
      plannedStartDate: project.plannedStartDate,
    },
    metrics: {
      velocityTasksPerDay: round(velocityTasksPerDay, 2),
      scopeDelta,
      daysOffPlan: round(daysOffPlan, 2),
      predictedEndDate: new Date(predictedEndMs).toISOString(),
      completedTasks: completed.length,
      totalTasks: total,
    },
    activitySummary,
  });

  const snapshot: TimelineSnapshot = {
    id: nanoid(),
    projectId,
    computedAt: new Date().toISOString(),
    status: classify(daysOffPlan),
    predictedEndDate: new Date(predictedEndMs).toISOString(),
    daysOffPlan: round(daysOffPlan, 2),
    velocityTasksPerDay: round(velocityTasksPerDay, 2),
    scopeDelta,
    deviations: reasoning.deviations,
    recommendations: reasoning.recommendations,
    narrative: reasoning.narrative,
  };

  await db.insert(timelineSnapshots).values({
    id: snapshot.id,
    projectId: snapshot.projectId,
    computedAt: snapshot.computedAt,
    status: snapshot.status,
    predictedEndDate: snapshot.predictedEndDate,
    daysOffPlan: snapshot.daysOffPlan,
    velocityTasksPerDay: snapshot.velocityTasksPerDay,
    scopeDelta: snapshot.scopeDelta,
    deviations: snapshot.deviations,
    recommendations: snapshot.recommendations,
    narrative: snapshot.narrative,
  });

  return snapshot;
}

function round(n: number, places: number): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}
