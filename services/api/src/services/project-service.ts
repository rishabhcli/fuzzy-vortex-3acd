import { eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { actors, projectMembers, projects } from "../db/schema.js";
import { newId } from "../ids.js";

export async function ensureActor(
  db: Database,
  actorId: string,
  displayName: string,
): Promise<void> {
  await db.insert(actors).values({ id: actorId, displayName }).onConflictDoNothing();
}

export async function createProject(
  db: Database,
  input: { name: string; actorId: string },
): Promise<{ id: string; name: string }> {
  const id = newId("proj");
  await db.insert(projects).values({ id, name: input.name });
  await db.insert(projectMembers).values({ projectId: id, actorId: input.actorId });
  return { id, name: input.name };
}

export async function getProject(
  db: Database,
  projectId: string,
): Promise<{ id: string; name: string } | null> {
  const [row] = await db.select().from(projects).where(eq(projects.id, projectId));
  return row ? { id: row.id, name: row.name } : null;
}

export async function listProjectsForActor(
  db: Database,
  actorId: string,
): Promise<{ id: string; name: string }[]> {
  const rows = await db
    .select({ id: projects.id, name: projects.name })
    .from(projectMembers)
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .where(eq(projectMembers.actorId, actorId));
  return rows;
}
