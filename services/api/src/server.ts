import cookie from "@fastify/cookie";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { and, desc, eq } from "drizzle-orm";
import { signActorToken, verifyActorToken } from "./auth.js";
import { db } from "./db/client.js";
import {
  changeRequests,
  classificationResults,
  artifacts as artifactsTable,
  auditEvents,
  sourceVersions,
} from "./db/schema.js";
import { createModelProvider } from "@scopesignal/models";
import { createObjectStorage } from "./object-storage.js";
import { ForbiddenError, assertProjectMember } from "./services/authorization.js";
import {
  ensureActor,
  createProject,
  getProject,
  listProjectsForActor,
} from "./services/project-service.js";
import { ingestSourceForProject } from "./services/ingestion-service.js";
import {
  NotFoundError as GraphNotFoundError,
  acknowledgeFinding,
  decideEdge,
  decideNode,
  reviewGraph,
} from "./services/graph-service.js";
import { loadEvidenceSpans, loadGraphSnapshot } from "./services/node-edge-helpers.js";
import {
  BaselineBlockedError,
  UnreviewedProposalsError,
  freezeBaseline,
  getBaseline,
  latestBaseline,
} from "./services/baseline-service.js";
import { NoBaselineError, submitChangeRequest } from "./services/change-service.js";
import {
  ConflictError,
  NotFoundError as ArtifactNotFoundError,
  approveArtifact,
  editArtifact,
  rejectArtifact,
} from "./services/artifact-service.js";

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "scopesignal_session";
const storage = createObjectStorage();
const provider = createModelProvider();

declare module "fastify" {
  interface FastifyRequest {
    actorId: string;
  }
}

function sendError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof ForbiddenError)
    return reply.code(403).send({ error: "forbidden", message: error.message });
  if (error instanceof GraphNotFoundError || error instanceof ArtifactNotFoundError) {
    return reply.code(404).send({ error: "not_found", message: error.message });
  }
  if (error instanceof BaselineBlockedError) {
    return reply.code(409).send({ error: "baseline_blocked", blockers: error.blockers });
  }
  if (error instanceof UnreviewedProposalsError) {
    return reply.code(409).send({
      error: "unreviewed_proposals",
      message: error.message,
      pendingNodeIds: error.pendingNodeIds,
      pendingEdgeIds: error.pendingEdgeIds,
    });
  }
  if (error instanceof NoBaselineError)
    return reply.code(409).send({ error: "no_baseline", message: error.message });
  if (error instanceof ConflictError)
    return reply.code(409).send({ error: "conflict", message: error.message });
  console.error(error);
  return reply
    .code(500)
    .send({ error: "internal_error", message: "Something went wrong processing this request." });
}

export function buildServer(): FastifyInstance {
  const app = Fastify({ logger: false });
  app.register(cookie);

  app.addHook("preHandler", async (request: FastifyRequest, reply: FastifyReply) => {
    if (
      request.url.startsWith("/health") ||
      request.url.startsWith("/auth/login") ||
      request.url.startsWith("/auth/logout")
    )
      return;
    const token = request.cookies[SESSION_COOKIE_NAME];
    const actorId = verifyActorToken(token);
    if (!actorId) {
      reply
        .code(401)
        .send({ error: "unauthenticated", message: "Sign in via POST /auth/login first." });
      return reply;
    }
    request.actorId = actorId;
  });

  app.get("/health", async () => ({ status: "ok" }));

  app.post<{ Body: { actorId: string; displayName?: string } }>(
    "/auth/login",
    async (request, reply) => {
      const { actorId, displayName } = request.body;
      await ensureActor(db, actorId, displayName ?? actorId);
      reply.setCookie(SESSION_COOKIE_NAME, signActorToken(actorId), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
      });
      return { actorId };
    },
  );

  app.post("/auth/logout", async (_request, reply) => {
    reply.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    return { ok: true };
  });

  app.get("/me", async (request) => ({ actorId: request.actorId }));

  app.get("/projects", async (request) => listProjectsForActor(db, request.actorId));

  app.post<{ Body: { name: string } }>("/projects", async (request) =>
    createProject(db, { name: request.body.name, actorId: request.actorId }),
  );

  app.get<{ Params: { projectId: string } }>("/projects/:projectId", async (request, reply) => {
    try {
      await assertProjectMember(db, request.params.projectId, request.actorId);
      const project = await getProject(db, request.params.projectId);
      if (!project) return reply.code(404).send({ error: "not_found" });
      return project;
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get<{ Params: { projectId: string } }>(
    "/projects/:projectId/sources",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const rows = await db
          .select()
          .from(sourceVersions)
          .where(eq(sourceVersions.projectId, request.params.projectId))
          .orderBy(desc(sourceVersions.importedAt));
        return rows;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{
    Params: { projectId: string };
    Body: {
      kind: string;
      filename: string;
      mimeType: string;
      contentBase64: string;
      sourceId?: string;
    };
  }>("/projects/:projectId/sources", async (request, reply) => {
    try {
      await assertProjectMember(db, request.params.projectId, request.actorId);
      const result = await ingestSourceForProject(db, storage, provider, {
        projectId: request.params.projectId,
        actorId: request.actorId,
        kind: request.body.kind as never,
        filename: request.body.filename,
        mimeType: request.body.mimeType,
        buffer: Buffer.from(request.body.contentBase64, "base64"),
        ...(request.body.sourceId ? { sourceId: request.body.sourceId } : {}),
      });
      return result;
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get<{ Params: { projectId: string } }>(
    "/projects/:projectId/graph",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const snapshot = await loadGraphSnapshot(db, request.params.projectId);
        const review = await reviewGraph(db, request.params.projectId);
        const evidenceSpans = await loadEvidenceSpans(db, request.params.projectId);
        return {
          ...snapshot,
          findings: review.findings,
          blockersResolved: review.blockersResolved,
          evidenceSpans,
        };
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{
    Params: { projectId: string; nodeId: string };
    Body: { decision: "approved" | "rejected" };
  }>("/projects/:projectId/graph/nodes/:nodeId/decision", async (request, reply) => {
    try {
      await assertProjectMember(db, request.params.projectId, request.actorId);
      await decideNode(db, {
        projectId: request.params.projectId,
        nodeId: request.params.nodeId,
        actorId: request.actorId,
        decision: request.body.decision,
      });
      return { ok: true };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post<{
    Params: { projectId: string; edgeId: string };
    Body: { decision: "approved" | "rejected" };
  }>("/projects/:projectId/graph/edges/:edgeId/decision", async (request, reply) => {
    try {
      await assertProjectMember(db, request.params.projectId, request.actorId);
      await decideEdge(db, {
        projectId: request.params.projectId,
        edgeId: request.params.edgeId,
        actorId: request.actorId,
        decision: request.body.decision,
      });
      return { ok: true };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post<{ Params: { projectId: string; findingId: string } }>(
    "/projects/:projectId/findings/:findingId/acknowledge",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        await acknowledgeFinding(db, {
          projectId: request.params.projectId,
          findingId: request.params.findingId,
          actorId: request.actorId,
        });
        return { ok: true };
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.get<{ Params: { projectId: string } }>(
    "/projects/:projectId/baselines",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const latest = await latestBaseline(db, request.params.projectId);
        return { latest };
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{ Params: { projectId: string } }>(
    "/projects/:projectId/baselines",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const baseline = await freezeBaseline(db, {
          projectId: request.params.projectId,
          actorId: request.actorId,
        });
        return baseline;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.get<{ Params: { projectId: string; baselineId: string } }>(
    "/projects/:projectId/baselines/:baselineId",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const baseline = await getBaseline(db, request.params.projectId, request.params.baselineId);
        if (!baseline) return reply.code(404).send({ error: "not_found" });
        return baseline;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.get<{ Params: { projectId: string } }>(
    "/projects/:projectId/change-requests",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const rows = await db
          .select()
          .from(changeRequests)
          .where(eq(changeRequests.projectId, request.params.projectId))
          .orderBy(desc(changeRequests.submittedAt));
        return rows;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{ Params: { projectId: string }; Body: { requestText: string } }>(
    "/projects/:projectId/change-requests",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const result = await submitChangeRequest(db, storage, provider, {
          projectId: request.params.projectId,
          actorId: request.actorId,
          requestText: request.body.requestText,
        });
        return result;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.get<{ Params: { projectId: string; changeRequestId: string } }>(
    "/projects/:projectId/change-requests/:changeRequestId",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const [cr] = await db
          .select()
          .from(changeRequests)
          .where(
            and(
              eq(changeRequests.id, request.params.changeRequestId),
              eq(changeRequests.projectId, request.params.projectId),
            ),
          );
        if (!cr) return reply.code(404).send({ error: "not_found" });
        const [classification] = await db
          .select()
          .from(classificationResults)
          .where(eq(classificationResults.changeRequestId, cr.id));
        const [artifact] = classification
          ? await db
              .select()
              .from(artifactsTable)
              .where(eq(artifactsTable.classificationResultId, classification.id))
          : [];
        return {
          changeRequest: cr,
          classification: classification ?? null,
          artifact: artifact ?? null,
        };
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{ Params: { projectId: string; artifactId: string }; Body: { editedText: string } }>(
    "/projects/:projectId/artifacts/:artifactId/edit",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        await editArtifact(db, {
          projectId: request.params.projectId,
          artifactId: request.params.artifactId,
          actorId: request.actorId,
          editedText: request.body.editedText,
        });
        return { ok: true };
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{ Params: { projectId: string; artifactId: string } }>(
    "/projects/:projectId/artifacts/:artifactId/approve",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const result = await approveArtifact(db, {
          projectId: request.params.projectId,
          artifactId: request.params.artifactId,
          actorId: request.actorId,
        });
        return result;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.post<{ Params: { projectId: string; artifactId: string } }>(
    "/projects/:projectId/artifacts/:artifactId/reject",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        await rejectArtifact(db, {
          projectId: request.params.projectId,
          artifactId: request.params.artifactId,
          actorId: request.actorId,
        });
        return { ok: true };
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  app.get<{ Params: { projectId: string } }>(
    "/projects/:projectId/audit",
    async (request, reply) => {
      try {
        await assertProjectMember(db, request.params.projectId, request.actorId);
        const rows = await db
          .select()
          .from(auditEvents)
          .where(eq(auditEvents.projectId, request.params.projectId))
          .orderBy(desc(auditEvents.createdAt));
        return rows;
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );

  return app;
}
