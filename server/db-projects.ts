import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  companies,
  projects,
  projectMembers,
  tasks,
  activities,
  alerts,
  timeEntries,
  type InsertCompany,
  type InsertProject,
  type InsertTask,
  type InsertActivity,
  type InsertAlert,
  type InsertProjectMember,
  type InsertTimeEntry,
} from "../drizzle/schema";

let _dbProj: ReturnType<typeof drizzle> | null = null;
async function getDb() {
  if (!_dbProj && process.env.DATABASE_URL) {
    try { _dbProj = drizzle(process.env.DATABASE_URL); } catch { _dbProj = null; }
  }
  return _dbProj;
}

// ─── Companies ────────────────────────────────────────────────────────────────

export async function getUserCompanies(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(companies).where(eq(companies.ownerId, userId)).orderBy(desc(companies.createdAt));
}

export async function getCompanyById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createCompany(data: InsertCompany) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(companies).values(data);
  return result[0].insertId;
}

export async function updateCompany(id: number, data: Partial<InsertCompany>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(companies).set(data).where(eq(companies.id, id));
}

export async function deleteCompany(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(companies).where(eq(companies.id, id));
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export async function getProjectsByCompany(companyId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(projects).where(eq(projects.companyId, companyId)).orderBy(desc(projects.updatedAt));
}

export async function getProjectById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getAllUserProjects(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const userCompanies = await getUserCompanies(userId);
  const companyIds = userCompanies.map((c: typeof userCompanies[0]) => c.id);
  if (companyIds.length === 0) return [];
  const companyMap = new Map(userCompanies.map((c: typeof userCompanies[0]) => [c.id, c.name]));
  const rows = await db
    .select()
    .from(projects)
    .where(sql`${projects.companyId} IN (${sql.join(companyIds.map((id: number) => sql`${id}`), sql`, `)})`)
    .orderBy(desc(projects.updatedAt));
  return rows.map((p: typeof rows[0]) => ({ ...p, companyName: companyMap.get(p.companyId) ?? "" }));
}

export async function createProject(data: InsertProject) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(projects).values(data);
  return result[0].insertId;
}

export async function updateProject(id: number, data: Partial<InsertProject>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(projects).set(data).where(eq(projects.id, id));
}

export async function deleteProject(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(projects).where(eq(projects.id, id));
}

export async function recalcProjectProgress(projectId: number) {
  const db = await getDb();
  if (!db) return;
  const allTasks = await db.select().from(tasks).where(eq(tasks.projectId, projectId));
  if (allTasks.length === 0) {
    await db.update(projects).set({ progress: 0 }).where(eq(projects.id, projectId));
    return;
  }
  const done = allTasks.filter((t: typeof allTasks[0]) => t.status === "done").length;
  const progress = Math.round((done / allTasks.length) * 100);
  await db.update(projects).set({ progress }).where(eq(projects.id, projectId));
}

// ─── Project Members ──────────────────────────────────────────────────────────

export async function getProjectMembers(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(projectMembers).where(eq(projectMembers.projectId, projectId));
}

export async function addProjectMember(data: InsertProjectMember) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(projectMembers).values(data);
  return result[0].insertId;
}

export async function removeProjectMember(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(projectMembers).where(
    and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId))
  );
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export async function getTasksByProject(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(desc(tasks.updatedAt));
}

export async function getTasksByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tasks).where(eq(tasks.assignedTo, userId)).orderBy(desc(tasks.updatedAt));
}

export async function getTaskById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createTask(data: InsertTask) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(tasks).values(data);
  return result[0].insertId;
}

export async function updateTask(id: number, data: Partial<InsertTask>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(tasks).set(data).where(eq(tasks.id, id));
}

export async function deleteTask(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(tasks).where(eq(tasks.id, id));
}

// ─── Activities ───────────────────────────────────────────────────────────────

export async function getProjectActivities(projectId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(activities)
    .where(eq(activities.projectId, projectId))
    .orderBy(desc(activities.createdAt))
    .limit(limit);
}

export async function getRecentActivities(userId: number, limit = 10) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(activities)
    .where(eq(activities.userId, userId))
    .orderBy(desc(activities.createdAt))
    .limit(limit);
}

export async function createActivity(data: InsertActivity) {
  const db = await getDb();
  if (!db) return;
  await db.insert(activities).values(data);
}

// ─── Alerts ───────────────────────────────────────────────────────────────────

export async function getUserAlerts(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(alerts)
    .where(eq(alerts.userId, userId))
    .orderBy(desc(alerts.createdAt))
    .limit(50);
}

export async function getUnreadAlertCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(alerts)
    .where(and(eq(alerts.userId, userId), eq(alerts.read, false)));
  return Number(rows[0]?.count ?? 0);
}

export async function createAlert(data: InsertAlert) {
  const db = await getDb();
  if (!db) return;
  await db.insert(alerts).values(data);
}

export async function markAlertRead(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(alerts).set({ read: true }).where(eq(alerts.id, id));
}

export async function markAllAlertsRead(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(alerts).set({ read: true }).where(eq(alerts.userId, userId));
}

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

export async function getDashboardStats(userId: number) {
  const db = await getDb();
  if (!db) return { activeProjects: 0, pendingTasks: 0, completedTasks: 0, avgProgress: 0 };

  const userCompanies = await getUserCompanies(userId);
  const companyIds = userCompanies.map((c: typeof userCompanies[0]) => c.id);

  if (companyIds.length === 0) {
    return { activeProjects: 0, pendingTasks: 0, completedTasks: 0, avgProgress: 0 };
  }

  const allProjects = await db
    .select()
    .from(projects)
    .where(sql`${projects.companyId} IN (${sql.join(companyIds.map((id: number) => sql`${id}`), sql`, `)})`);

  const activeProjects = allProjects.filter((p: typeof allProjects[0]) => p.status === "active").length;
  const avgProgress =
    allProjects.length > 0
      ? Math.round(allProjects.reduce((sum: number, p: typeof allProjects[0]) => sum + p.progress, 0) / allProjects.length)
      : 0;

  const projectIds = allProjects.map((p: typeof allProjects[0]) => p.id);
  if (projectIds.length === 0) {
    return { activeProjects, pendingTasks: 0, completedTasks: 0, avgProgress };
  }

  const allTasks = await db
    .select()
    .from(tasks)
    .where(sql`${tasks.projectId} IN (${sql.join(projectIds.map((id: number) => sql`${id}`), sql`, `)})`);

  const pendingTasks = allTasks.filter((t: typeof allTasks[0]) => t.status !== "done").length;
  const completedTasks = allTasks.filter((t: typeof allTasks[0]) => t.status === "done").length;

  return { activeProjects, pendingTasks, completedTasks, avgProgress };
}

// ─── Time Entries ───────────────────────────────────────────────────────────────────

export async function getUserTimeEntries(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(timeEntries).where(eq(timeEntries.userId, userId)).orderBy(desc(timeEntries.createdAt));
}

export async function createTimeEntry(data: InsertTimeEntry) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(timeEntries).values(data);
  return result[0].insertId;
}

export async function deleteTimeEntry(id: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(timeEntries).where(and(eq(timeEntries.id, id), eq(timeEntries.userId, userId)));
  return { success: true };
}
