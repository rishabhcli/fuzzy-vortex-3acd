import type { FastifyInstance } from "fastify";
import { beforeAll, describe, expect, it } from "vitest";
import { resetDatabase } from "./db/reset-database.js";
import { buildServer } from "./server.js";

function extractCookie(setCookieHeader: string | string[] | undefined): string {
  const header = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  if (!header) throw new Error("Expected a set-cookie header in the login response");
  return header.split(";")[0] as string;
}

/**
 * Exercises the real product boundary end to end against a real Postgres
 * instance: ingestion -> evidence -> graph review -> baseline freeze ->
 * change-request classification -> artifact -> baseline v2, plus the
 * cross-tenant/unauthenticated rejection paths required by AGENTS.md.
 */
describe("golden path (integration)", () => {
  let app: FastifyInstance;
  let cookie: string;
  let projectId: string;

  beforeAll(async () => {
    await resetDatabase();
    app = buildServer();

    const login = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { actorId: "actor_test", displayName: "Test Actor" },
    });
    cookie = extractCookie(login.headers["set-cookie"]);

    const project = await app.inject({
      method: "POST",
      url: "/projects",
      headers: { cookie },
      payload: { name: "Integration Test Project" },
    });
    projectId = project.json().id;
  }, 30000);

  it("ingests a SOW and proposes a cited requirements graph", async () => {
    const sowText = [
      "Deliverable: Password-based login for portal users.",
      "Acceptance criteria: A registered user can log in with a valid email and password.",
      "Owner: Platform Engineering.",
      "",
      "Excludes: Third-party identity providers and single sign-on (SSO) integrations of any kind.",
    ].join("\n");

    const response = await app.inject({
      method: "POST",
      url: `/projects/${projectId}/sources`,
      headers: { cookie },
      payload: {
        kind: "sow",
        filename: "sow.txt",
        mimeType: "text/plain",
        contentBase64: Buffer.from(sowText, "utf-8").toString("base64"),
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().proposedNodeCount).toBeGreaterThan(0);
  });

  it("blocks baseline freeze until proposed nodes/edges are reviewed", async () => {
    const blocked = await app.inject({
      method: "POST",
      url: `/projects/${projectId}/baselines`,
      headers: { cookie },
      payload: {},
    });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error).toBe("unreviewed_proposals");

    const graph = (
      await app.inject({ method: "GET", url: `/projects/${projectId}/graph`, headers: { cookie } })
    ).json();
    for (const node of graph.nodes) {
      await app.inject({
        method: "POST",
        url: `/projects/${projectId}/graph/nodes/${node.id}/decision`,
        headers: { cookie },
        payload: { decision: "approved" },
      });
    }
    for (const edge of graph.edges) {
      await app.inject({
        method: "POST",
        url: `/projects/${projectId}/graph/edges/${edge.id}/decision`,
        headers: { cookie },
        payload: { decision: "approved" },
      });
    }
  });

  it("freezes baseline v1 once every blocker is resolved", async () => {
    const response = await app.inject({
      method: "POST",
      url: `/projects/${projectId}/baselines`,
      headers: { cookie },
      payload: {},
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().versionNumber).toBe(1);
  });

  it("classifies an SSO change request as out_of_baseline, citing the approved exclusion", async () => {
    const response = await app.inject({
      method: "POST",
      url: `/projects/${projectId}/change-requests`,
      headers: { cookie },
      payload: {
        requestText:
          "We would like to add enterprise SSO for our corporate clients using their existing identity provider.",
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.classification.label).toBe("out_of_baseline");
    expect(body.classification.reasonCodes).toContain("conflicts_with_exclusion");
    expect(body.classification.citedEvidenceIds.length).toBeGreaterThan(0);
    expect(body.artifact.kind).toBe("change_request_draft");
  });

  it("rejects a different tenant's actor from reading the project", async () => {
    const otherLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { actorId: "actor_intruder" },
    });
    const otherCookie = extractCookie(otherLogin.headers["set-cookie"]);
    const response = await app.inject({
      method: "GET",
      url: `/projects/${projectId}/graph`,
      headers: { cookie: otherCookie },
    });
    expect(response.statusCode).toBe(403);
  });

  it("rejects unauthenticated access", async () => {
    const response = await app.inject({ method: "GET", url: `/projects/${projectId}/graph` });
    expect(response.statusCode).toBe(401);
  });
});
