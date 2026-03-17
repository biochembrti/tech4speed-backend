/**
 * Funções de autenticação para o sistema web (email + senha).
 * Usa a tabela webUsers com senhas hasheadas via bcryptjs.
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import bcrypt from "bcryptjs";
import { webUsers, type InsertWebUser } from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;
async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); } catch { _db = null; }
  }
  return _db;
}

export async function loginWebUser(email: string, password: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(webUsers)
    .where(eq(webUsers.email, email.toLowerCase()))
    .limit(1);
  const user = rows[0];
  if (!user || !user.active) return null;
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return null;
  const { passwordHash: _, ...safeUser } = user;
  return safeUser;
}

export async function createWebUser(data: { name: string; email: string; password: string; role?: "admin" | "gerente" | "consultor" }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const passwordHash = await bcrypt.hash(data.password, 10);
  const result = await db.insert(webUsers).values({
    name: data.name,
    email: data.email.toLowerCase(),
    passwordHash,
    role: data.role || "consultor",
    active: true,
  });
  return (result[0] as any).insertId as number;
}

export async function listWebUsers() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    id: webUsers.id,
    name: webUsers.name,
    email: webUsers.email,
    role: webUsers.role,
    active: webUsers.active,
    createdAt: webUsers.createdAt,
  }).from(webUsers).orderBy(webUsers.createdAt);
  return rows;
}

export async function updateWebUser(id: number, data: { name?: string; email?: string; password?: string; role?: "admin" | "gerente" | "consultor"; active?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const update: Partial<InsertWebUser> = {};
  if (data.name !== undefined) update.name = data.name;
  if (data.email !== undefined) update.email = data.email.toLowerCase();
  if (data.role !== undefined) update.role = data.role;
  if (data.active !== undefined) update.active = data.active;
  if (data.password) update.passwordHash = await bcrypt.hash(data.password, 10);
  await db.update(webUsers).set(update).where(eq(webUsers.id, id));
  return true;
}

export async function deleteWebUser(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(webUsers).where(eq(webUsers.id, id));
  return true;
}

export async function ensureDefaultUsers() {
  const db = await getDb();
  if (!db) return;
  // Verificar se já existe o admin
  const existing = await db.select({ id: webUsers.id }).from(webUsers).limit(1);
  if (existing.length > 0) return; // já inicializado
  // Criar usuários padrão
  const defaults = [
    { name: "Thyago Silva", email: "thyago.silva@tech4speed.com.br", password: "Nicolas@1601", role: "admin" as const },
    { name: "Consultor Demo", email: "consultor@tech4speed.com.br", password: "tech4speed", role: "consultor" as const },
    { name: "Gerente Demo", email: "gerente@tech4speed.com.br", password: "gerente123", role: "gerente" as const },
  ];
  for (const u of defaults) {
    await createWebUser(u);
    console.log(`[WebAuth] Usuário criado: ${u.email}`);
  }
}
