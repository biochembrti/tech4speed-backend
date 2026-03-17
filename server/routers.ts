import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import * as dbp from "./db-projects";

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // ─── Companies ──────────────────────────────────────────────────────────
  companies: router({
    list: protectedProcedure.query(({ ctx }) => dbp.getUserCompanies(ctx.user.id)),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => dbp.getCompanyById(input.id)),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        consultancyName: z.string().min(1).max(255).default("Tech4Speed"),
        industry: z.string().max(100).optional(),
        logoUrl: z.string().optional(),
      }))
      .mutation(({ ctx, input }) => dbp.createCompany({ ...input, ownerId: ctx.user.id })),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        consultancyName: z.string().min(1).max(255).optional(),
        industry: z.string().max(100).optional(),
        logoUrl: z.string().optional(),
      }))
      .mutation(({ input }) => { const { id, ...data } = input; return dbp.updateCompany(id, data); }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => dbp.deleteCompany(input.id)),
  }),

  // ─── Projects ───────────────────────────────────────────────────────────
  projects: router({
    listAll: protectedProcedure.query(({ ctx }) => dbp.getAllUserProjects(ctx.user.id)),
    listByCompany: protectedProcedure
      .input(z.object({ companyId: z.number() }))
      .query(({ input }) => dbp.getProjectsByCompany(input.companyId)),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => dbp.getProjectById(input.id)),
    create: protectedProcedure
      .input(z.object({
        companyId: z.number(),
        title: z.string().min(1).max(255),
        description: z.string().optional(),
        status: z.enum(["active", "paused", "completed", "archived"]).default("active"),
        priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
        startDate: z.string().optional(),
        dueDate: z.string().optional(),
      }))
      .mutation(({ ctx, input }) => dbp.createProject({
        ...input,
        startDate: input.startDate ? new Date(input.startDate) : undefined,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
        createdBy: ctx.user.id,
        progress: 0,
      })),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        status: z.enum(["active", "paused", "completed", "archived"]).optional(),
        priority: z.enum(["low", "medium", "high", "critical"]).optional(),
        dueDate: z.string().optional(),
        order: z.number().optional(),
      }))
      .mutation(({ input }) => {
        const { id, ...data } = input;
        return dbp.updateProject(id, { ...data, dueDate: data.dueDate ? new Date(data.dueDate) : undefined });
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => dbp.deleteProject(input.id)),
  }),

  // ─── Tasks ──────────────────────────────────────────────────────────────
  tasks: router({
    listByProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(({ input }) => dbp.getTasksByProject(input.projectId)),
    listMine: protectedProcedure.query(({ ctx }) => dbp.getTasksByUser(ctx.user.id)),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => dbp.getTaskById(input.id)),
    create: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        title: z.string().min(1).max(255),
        description: z.string().optional(),
        status: z.enum(["backlog", "in_progress", "review", "done"]).default("backlog"),
        priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
        assignedTo: z.number().optional(),
        dueDate: z.string().optional(),
        estimatedHours: z.number().optional(),
        tags: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const taskId = await dbp.createTask({
          ...input,
          dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
          createdBy: ctx.user.id,
        });
        await dbp.createActivity({ projectId: input.projectId, taskId, userId: ctx.user.id, type: "task_created", description: `Tarefa "${input.title}" criada` });
        await dbp.recalcProjectProgress(input.projectId);
        return taskId;
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        status: z.enum(["backlog", "in_progress", "review", "done"]).optional(),
        priority: z.enum(["low", "medium", "high", "critical"]).optional(),
        assignedTo: z.number().nullable().optional(),
        dueDate: z.string().optional(),
        estimatedHours: z.number().optional(),
        loggedHours: z.number().optional(),
        tags: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        const task = await dbp.getTaskById(id);
        if (!task) throw new Error("Task not found");
        await dbp.updateTask(id, { ...data, dueDate: data.dueDate ? new Date(data.dueDate) : undefined, completedAt: data.status === "done" ? new Date() : undefined });
        if (data.status && data.status !== task.status) {
          await dbp.createActivity({ projectId: task.projectId, taskId: id, userId: ctx.user.id, type: "task_moved", description: `Tarefa "${task.title}" movida para ${data.status}` });
          await dbp.recalcProjectProgress(task.projectId);
        }
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const task = await dbp.getTaskById(input.id);
        if (task) { await dbp.deleteTask(input.id); await dbp.recalcProjectProgress(task.projectId); }
        return { success: true };
      }),
  }),

  // ─── Activities ─────────────────────────────────────────────────────────
  activities: router({
    listByProject: protectedProcedure
      .input(z.object({ projectId: z.number(), limit: z.number().default(20) }))
      .query(({ input }) => dbp.getProjectActivities(input.projectId, input.limit)),
    listRecent: protectedProcedure.query(({ ctx }) => dbp.getRecentActivities(ctx.user.id)),
  }),

  // ─── Alerts ─────────────────────────────────────────────────────────────
  alerts: router({
    list: protectedProcedure.query(({ ctx }) => dbp.getUserAlerts(ctx.user.id)),
    unreadCount: protectedProcedure.query(({ ctx }) => dbp.getUnreadAlertCount(ctx.user.id)),
    markRead: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => dbp.markAlertRead(input.id)),
    markAllRead: protectedProcedure.mutation(({ ctx }) => dbp.markAllAlertsRead(ctx.user.id)),
  }),
  // ─── Time Entries ───────────────────────────────────────────────────────────────────
  timeEntries: router({
    list: protectedProcedure.query(({ ctx }) => dbp.getUserTimeEntries(ctx.user.id)),
    create: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        taskId: z.number().optional(),
        description: z.string().min(1),
        date: z.string(),
        hours: z.number().int().min(0),
        minutes: z.number().int().min(0).max(59),
      }))
      .mutation(({ ctx, input }) => dbp.createTimeEntry({ ...input, userId: ctx.user.id })),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) => dbp.deleteTimeEntry(input.id, ctx.user.id)),
  }),
  // ─── Dashboard ───────────────────────────────────────────────────────────────────
  dashboard: router({
    stats: protectedProcedure.query(({ ctx }) => dbp.getDashboardStats(ctx.user.id)),
  }),
});
export type AppRouter = typeof appRouter;
