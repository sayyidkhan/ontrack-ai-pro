import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  plannedStartDate: text("planned_start_date").notNull(),
  plannedEndDate: text("planned_end_date").notNull(),
  createdAt: text("created_at").notNull(),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull(),
  estimateHours: real("estimate_hours"),
  actualHours: real("actual_hours"),
  assignee: text("assignee"),
  startedAt: text("started_at"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const activities = sqliteTable("activities", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  taskId: text("task_id").references(() => tasks.id),
  kind: text("kind").notNull(),
  actor: text("actor").notNull(),
  occurredAt: text("occurred_at").notNull(),
  ref: text("ref"),
  summary: text("summary").notNull(),
  payload: text("payload", { mode: "json" }).notNull().$type<Record<string, unknown>>(),
});

export const timelineSnapshots = sqliteTable("timeline_snapshots", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  computedAt: text("computed_at").notNull(),
  status: text("status").notNull(),
  predictedEndDate: text("predicted_end_date").notNull(),
  daysOffPlan: real("days_off_plan").notNull(),
  velocityTasksPerDay: real("velocity_tasks_per_day").notNull(),
  scopeDelta: integer("scope_delta").notNull(),
  deviations: text("deviations", { mode: "json" }).notNull().$type<unknown[]>(),
  recommendations: text("recommendations", { mode: "json" }).notNull().$type<unknown[]>(),
  narrative: text("narrative").notNull(),
});

export type ProjectRow = typeof projects.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export type ActivityRow = typeof activities.$inferSelect;
export type TimelineSnapshotRow = typeof timelineSnapshots.$inferSelect;
