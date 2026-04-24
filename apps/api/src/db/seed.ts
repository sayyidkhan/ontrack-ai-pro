import { nanoid } from "nanoid";
import { db } from "./client";
import { projects, tasks } from "./schema";

async function seed() {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);
  end.setDate(end.getDate() + 7);

  const projectId = nanoid();
  await db.insert(projects).values({
    id: projectId,
    name: "Hackathon Demo Project",
    description: "5 features in 7 days",
    plannedStartDate: start.toISOString(),
    plannedEndDate: end.toISOString(),
    createdAt: now.toISOString(),
  });

  const features = [
    "Auth module",
    "Activity ingestion API",
    "Timeline computation",
    "Deviation explainer",
    "Frontend timeline view",
  ];

  for (const title of features) {
    await db.insert(tasks).values({
      id: nanoid(),
      projectId,
      title,
      description: null,
      status: "backlog",
      estimateHours: 8,
      actualHours: null,
      assignee: "demo-dev",
      startedAt: null,
      completedAt: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  }

  console.log(`Seeded project ${projectId} with ${features.length} tasks`);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
