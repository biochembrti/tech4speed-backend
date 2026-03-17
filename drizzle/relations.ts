import { relations } from "drizzle-orm";
import {
  users,
  companies,
  projects,
  projectMembers,
  tasks,
  activities,
  alerts,
} from "./schema";

export const usersRelations = relations(users, ({ many }) => ({
  companies: many(companies),
  projectMembers: many(projectMembers),
  tasks: many(tasks),
  activities: many(activities),
  alerts: many(alerts),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  owner: one(users, { fields: [companies.ownerId], references: [users.id] }),
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  company: one(companies, { fields: [projects.companyId], references: [companies.id] }),
  creator: one(users, { fields: [projects.createdBy], references: [users.id] }),
  members: many(projectMembers),
  tasks: many(tasks),
  activities: many(activities),
  alerts: many(alerts),
}));

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, { fields: [projectMembers.projectId], references: [projects.id] }),
  user: one(users, { fields: [projectMembers.userId], references: [users.id] }),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  project: one(projects, { fields: [tasks.projectId], references: [projects.id] }),
  assignee: one(users, { fields: [tasks.assignedTo], references: [users.id] }),
  creator: one(users, { fields: [tasks.createdBy], references: [users.id] }),
  activities: many(activities),
  alerts: many(alerts),
}));

export const activitiesRelations = relations(activities, ({ one }) => ({
  project: one(projects, { fields: [activities.projectId], references: [projects.id] }),
  task: one(tasks, { fields: [activities.taskId], references: [tasks.id] }),
  user: one(users, { fields: [activities.userId], references: [users.id] }),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  user: one(users, { fields: [alerts.userId], references: [users.id] }),
  project: one(projects, { fields: [alerts.projectId], references: [projects.id] }),
  task: one(tasks, { fields: [alerts.taskId], references: [tasks.id] }),
}));
