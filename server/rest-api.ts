/**
 * REST API pública para o frontend web (tech4speed-web).
 * Autenticação via API Key no header X-API-Key.
 * Todos os dados são do usuário admin (ownerId = 1).
 */
import type { Express, Request, Response } from "express";
import * as dbp from "./db-projects";
import * as auth from "./db-web-auth";

// API Key simples — pode ser alterada via variável de ambiente
const API_KEY = process.env.WEB_API_KEY || "t4speed-web-2026";

// ID do owner padrão (usuário admin no banco)
const DEFAULT_OWNER_ID = 1;

function requireApiKey(req: Request, res: Response): boolean {
  const key = req.headers["x-api-key"];
  if (key !== API_KEY) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

/** Verifica se o header X-User-Role é "admin". Retorna false e envia 403 se não for. */
function requireAdmin(req: Request, res: Response): boolean {
  const role = req.headers["x-user-role"];
  if (role !== "admin") {
    res.status(403).json({ error: "Apenas administradores podem realizar esta ação" });
    return false;
  }
  return true;
}

export function registerRestRoutes(app: Express) {
  // Inicializar usuários padrão ao subir o servidor
  auth.ensureDefaultUsers().catch(console.error);

  // ─── Health Check (keep-alive) ───────────────────────────────────────────────
  app.get("/api/rest/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // ─── Auth (Web Users) ─────────────────────────────────────────────────────────
  app.post("/api/rest/auth/login", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: "Email e senha são obrigatórios" });
        return;
      }
      const user = await auth.loginWebUser(email, password);
      if (!user) {
        res.status(401).json({ error: "E-mail ou senha incorretos." });
        return;
      }
      res.json({ success: true, user });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/rest/auth/users", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const users = await auth.listWebUsers();
      res.json(users);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/rest/auth/users", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    if (!requireAdmin(req, res)) return;
    try {
      const { name, email, password, role } = req.body;
      if (!name || !email || !password) {
        res.status(400).json({ error: "Nome, email e senha são obrigatórios" });
        return;
      }
      const id = await auth.createWebUser({ name, email, password, role });
      res.json({ id });
    } catch (e: any) {
      if (e?.message?.includes("Duplicate") || e?.code === "ER_DUP_ENTRY") {
        res.status(409).json({ error: "E-mail já cadastrado" });
      } else {
        res.status(500).json({ error: String(e) });
      }
    }
  });

  app.put("/api/rest/auth/users/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    if (!requireAdmin(req, res)) return;
    try {
      await auth.updateWebUser(Number(req.params.id), req.body);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/rest/auth/users/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    if (!requireAdmin(req, res)) return;
    try {
      await auth.deleteWebUser(Number(req.params.id));
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ─── Companies ──────────────────────────────────────────────────────────────
  app.get("/api/rest/companies", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const data = await dbp.getUserCompanies(DEFAULT_OWNER_ID);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/rest/companies", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { name, consultancyName } = req.body;
      const id = await dbp.createCompany({ name, consultancyName: consultancyName || "Tech4Speed", ownerId: DEFAULT_OWNER_ID });
      res.json({ id });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.put("/api/rest/companies/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      await dbp.updateCompany(Number(req.params.id), req.body);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/rest/companies/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      await dbp.deleteCompany(Number(req.params.id));
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ─── Projects ───────────────────────────────────────────────────────────────
  app.get("/api/rest/projects", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const data = await dbp.getAllUserProjects(DEFAULT_OWNER_ID);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/rest/projects", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { companyId, title, description, priority, status, dueDate, order } = req.body;
      const id = await dbp.createProject({
        companyId: Number(companyId),
        title,
        description,
        priority: priority || "medium",
        status: status || "active",
        dueDate: dueDate ? new Date(dueDate) : undefined,
        order: order ?? undefined,
        createdBy: DEFAULT_OWNER_ID,
      });
      res.json({ id });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.put("/api/rest/projects/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { title, description, status, priority, dueDate, order, progress } = req.body;
      // Montar apenas os campos enviados para evitar "No values to set"
      const updates: Record<string, unknown> = {};
      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (status !== undefined) updates.status = status;
      if (priority !== undefined) updates.priority = priority;
      if (dueDate !== undefined) updates.dueDate = dueDate ? new Date(dueDate) : null;
      if (order !== undefined) updates.order = order;
      if (progress !== undefined) updates.progress = progress;
      if (Object.keys(updates).length === 0) {
        return res.json({ success: true }); // nada a atualizar
      }
      await dbp.updateProject(Number(req.params.id), updates as Parameters<typeof dbp.updateProject>[1]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/rest/projects/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      await dbp.deleteProject(Number(req.params.id));
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ─── Tasks ──────────────────────────────────────────────────────────────────
  app.get("/api/rest/tasks", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      // Retorna todas as tarefas de todos os projetos do owner
      const allProjects = await dbp.getAllUserProjects(DEFAULT_OWNER_ID);
      const taskArrays = await Promise.all(
        allProjects.map((p: any) => dbp.getTasksByProject(p.id).catch(() => []))
      );
      const data = taskArrays.flat();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/rest/tasks/project/:projectId", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const data = await dbp.getTasksByProject(Number(req.params.projectId));
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/rest/tasks", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { projectId, title, description, status, priority, dueDate } = req.body;
      const id = await dbp.createTask({
        projectId: Number(projectId),
        title,
        description,
        status: status || "backlog",
        priority: priority || "medium",
        dueDate: dueDate ? new Date(dueDate) : undefined,
        createdBy: DEFAULT_OWNER_ID,
      });
      await dbp.recalcProjectProgress(Number(projectId));
      res.json({ id });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.put("/api/rest/tasks/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { title, description, status, priority, dueDate } = req.body;
      const task = await dbp.getTaskById(Number(req.params.id));
      await dbp.updateTask(Number(req.params.id), {
        title, description, status, priority,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        completedAt: status === "done" ? new Date() : undefined,
      });
      if (task) await dbp.recalcProjectProgress(task.projectId);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/rest/tasks/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const task = await dbp.getTaskById(Number(req.params.id));
      await dbp.deleteTask(Number(req.params.id));
      if (task) await dbp.recalcProjectProgress(task.projectId);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ─── Alerts ─────────────────────────────────────────────────────────────────
  app.get("/api/rest/alerts", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const data = await dbp.getUserAlerts(DEFAULT_OWNER_ID);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.put("/api/rest/alerts/:id/read", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      await dbp.markAlertRead(Number(req.params.id));
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.put("/api/rest/alerts/read-all", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      await dbp.markAllAlertsRead(DEFAULT_OWNER_ID);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ─── Time Entries ────────────────────────────────────────────────────────────
  app.get("/api/rest/time-entries", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const data = await dbp.getUserTimeEntries(DEFAULT_OWNER_ID);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/rest/time-entries", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const { projectId, taskId, description, date, hours, minutes } = req.body;
      const id = await dbp.createTimeEntry({
        projectId: Number(projectId),
        taskId: taskId ? Number(taskId) : undefined,
        description,
        date,
        hours: Number(hours),
        minutes: Number(minutes),
        userId: DEFAULT_OWNER_ID,
      });
      res.json({ id });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/rest/time-entries/:id", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      await dbp.deleteTimeEntry(Number(req.params.id), DEFAULT_OWNER_ID);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ─── Dashboard Stats ─────────────────────────────────────────────────────────
  app.get("/api/rest/dashboard/stats", async (req, res) => {
    if (!requireApiKey(req, res)) return;
    try {
      const data = await dbp.getDashboardStats(DEFAULT_OWNER_ID);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });
}
