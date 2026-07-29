import { and, eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { projectMembers } from "../db/schema.js";

export class ForbiddenError extends Error {}

/** Enforces the tenant/project authorization boundary before any project-scoped read/write. */
export async function assertProjectMember(
  db: Database,
  projectId: string,
  actorId: string,
): Promise<void> {
  const [membership] = await db
    .select()
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.actorId, actorId)))
    .limit(1);

  if (!membership) {
    throw new ForbiddenError(`Actor ${actorId} is not a member of project ${projectId}`);
  }
}
