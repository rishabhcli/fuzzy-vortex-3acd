import type {
  AuditEventRow,
  BaselineVersion,
  ChangeRequestDetail,
  ChangeRequestRow,
  GraphResponse,
  IngestSourceResult,
  ProjectSummary,
  SourceVersionRow,
  SubmitChangeRequestResult,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(
      typeof body === "object" && body !== null && "message" in body
        ? String((body as { message: unknown }).message)
        : `Request failed with status ${status}`,
    );
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await response.text();
  const body = text.length > 0 ? JSON.parse(text) : null;
  if (!response.ok) throw new ApiError(response.status, body);
  return body as T;
}

export const api = {
  login: (actorId: string, displayName?: string) =>
    request<{ actorId: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ actorId, displayName }),
    }),
  logout: () => request<{ ok: true }>("/auth/logout", { method: "POST", body: "{}" }),
  me: () => request<{ actorId: string }>("/me"),

  listProjects: () => request<ProjectSummary[]>("/projects"),
  createProject: (name: string) =>
    request<ProjectSummary>("/projects", { method: "POST", body: JSON.stringify({ name }) }),
  getProject: (id: string) => request<ProjectSummary>(`/projects/${id}`),

  listSources: (projectId: string) => request<SourceVersionRow[]>(`/projects/${projectId}/sources`),
  ingestSource: (
    projectId: string,
    input: { kind: string; filename: string; mimeType: string; contentBase64: string },
  ) =>
    request<IngestSourceResult>(`/projects/${projectId}/sources`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getGraph: (projectId: string) => request<GraphResponse>(`/projects/${projectId}/graph`),
  decideNode: (projectId: string, nodeId: string, decision: "approved" | "rejected") =>
    request(`/projects/${projectId}/graph/nodes/${nodeId}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    }),
  decideEdge: (projectId: string, edgeId: string, decision: "approved" | "rejected") =>
    request(`/projects/${projectId}/graph/edges/${edgeId}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    }),
  acknowledgeFinding: (projectId: string, findingId: string) =>
    request(`/projects/${projectId}/findings/${findingId}/acknowledge`, {
      method: "POST",
      body: "{}",
    }),

  getLatestBaseline: (projectId: string) =>
    request<{ latest: BaselineVersion | null }>(`/projects/${projectId}/baselines`),
  freezeBaseline: (projectId: string) =>
    request<BaselineVersion>(`/projects/${projectId}/baselines`, { method: "POST", body: "{}" }),
  getBaseline: (projectId: string, baselineId: string) =>
    request<BaselineVersion>(`/projects/${projectId}/baselines/${baselineId}`),

  listChangeRequests: (projectId: string) =>
    request<ChangeRequestRow[]>(`/projects/${projectId}/change-requests`),
  submitChangeRequest: (projectId: string, requestText: string) =>
    request<SubmitChangeRequestResult>(`/projects/${projectId}/change-requests`, {
      method: "POST",
      body: JSON.stringify({ requestText }),
    }),
  getChangeRequest: (projectId: string, changeRequestId: string) =>
    request<ChangeRequestDetail>(`/projects/${projectId}/change-requests/${changeRequestId}`),

  editArtifact: (projectId: string, artifactId: string, editedText: string) =>
    request(`/projects/${projectId}/artifacts/${artifactId}/edit`, {
      method: "POST",
      body: JSON.stringify({ editedText }),
    }),
  approveArtifact: (projectId: string, artifactId: string) =>
    request<{ newProposedNodeIds: string[] }>(
      `/projects/${projectId}/artifacts/${artifactId}/approve`,
      {
        method: "POST",
        body: "{}",
      },
    ),
  rejectArtifact: (projectId: string, artifactId: string) =>
    request(`/projects/${projectId}/artifacts/${artifactId}/reject`, {
      method: "POST",
      body: "{}",
    }),

  listAudit: (projectId: string) => request<AuditEventRow[]>(`/projects/${projectId}/audit`),
};
