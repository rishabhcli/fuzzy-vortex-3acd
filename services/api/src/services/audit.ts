import type { Database } from "../db/client.js";
import { auditEvents } from "../db/schema.js";
import { newId } from "../ids.js";

export async function recordAudit(
  db: Database,
  input: {
    projectId: string;
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    detail?: unknown;
  },
): Promise<void> {
  await db.insert(auditEvents).values({
    id: newId("audit"),
    projectId: input.projectId,
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    detail: input.detail ?? null,
  });
}
