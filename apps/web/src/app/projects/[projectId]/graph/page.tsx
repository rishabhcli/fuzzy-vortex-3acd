"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { GraphResponse, RequirementNode } from "@/lib/types";
import { StatusPill } from "@/components/StatusPill";
import { NodeKindBadge } from "@/components/NodeKindBadge";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonLine, SkeletonPanel } from "@/components/Skeleton";

export default function GraphPage() {
  const params = useParams<{ projectId: string }>();
  const router = useRouter();
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [freezing, setFreezing] = useState(false);
  const [freezeError, setFreezeError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState<"nodes" | "edges" | null>(null);

  const refresh = useCallback(() => {
    api
      .getGraph(params.projectId)
      .then(setGraph)
      .catch(() => setGraph(null));
  }, [params.projectId]);

  useEffect(() => refresh(), [refresh]);

  const spanById = useMemo(
    () => new Map((graph?.evidenceSpans ?? []).map((s) => [s.id, s])),
    [graph],
  );

  function citationFor(node: RequirementNode): string | null {
    const spanId = node.evidenceIds[0];
    if (!spanId) return null;
    return spanById.get(spanId)?.quote ?? null;
  }

  async function decideNode(nodeId: string, decision: "approved" | "rejected") {
    setBusyId(nodeId);
    try {
      await api.decideNode(params.projectId, nodeId, decision);
      refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function decideEdge(edgeId: string, decision: "approved" | "rejected") {
    setBusyId(edgeId);
    try {
      await api.decideEdge(params.projectId, edgeId, decision);
      refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function approveAllNodes() {
    if (!graph) return;
    setBulkBusy("nodes");
    try {
      const pending = graph.nodes.filter((n) => n.status === "proposed");
      for (const node of pending) {
        await api.decideNode(params.projectId, node.id, "approved");
      }
      refresh();
    } finally {
      setBulkBusy(null);
    }
  }

  async function approveAllEdges() {
    if (!graph) return;
    setBulkBusy("edges");
    try {
      const pending = graph.edges.filter((e) => e.status === "proposed");
      for (const edge of pending) {
        await api.decideEdge(params.projectId, edge.id, "approved");
      }
      refresh();
    } finally {
      setBulkBusy(null);
    }
  }

  async function acknowledge(findingId: string) {
    setBusyId(findingId);
    try {
      await api.acknowledgeFinding(params.projectId, findingId);
      refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function freeze() {
    setFreezing(true);
    setFreezeError(null);
    try {
      const baseline = await api.freezeBaseline(params.projectId);
      router.push(`/projects/${params.projectId}/baseline?frozen=${baseline.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.body && typeof error.body === "object") {
        const body = error.body as {
          error?: string;
          pendingNodeIds?: string[];
          pendingEdgeIds?: string[];
        };
        if (body.error === "unreviewed_proposals") {
          setFreezeError(
            `${(body.pendingNodeIds ?? []).length} node(s) and ${(body.pendingEdgeIds ?? []).length} edge(s) still need an approve/reject decision before you can freeze a baseline.`,
          );
        } else if (body.error === "baseline_blocked") {
          setFreezeError(
            "Unresolved blocker findings remain. Acknowledge or resolve them below before freezing.",
          );
        } else {
          setFreezeError("Could not freeze baseline.");
        }
      } else {
        setFreezeError("Could not freeze baseline.");
      }
    } finally {
      setFreezing(false);
    }
  }

  if (!graph) {
    return (
      <div className="stack">
        <div>
          <SkeletonLine width={260} />
          <div style={{ marginTop: 8 }}>
            <SkeletonLine width="80%" />
          </div>
        </div>
        <SkeletonPanel lines={2} />
        <SkeletonPanel lines={4} />
      </div>
    );
  }

  const pendingNodes = graph.nodes.filter((n) => n.status === "proposed");
  const pendingEdges = graph.edges.filter((e) => e.status === "proposed");
  const pendingCount = pendingNodes.length + pendingEdges.length;
  const blockers = graph.findings.filter((f) => f.severity === "blocker");
  const warnings = graph.findings.filter((f) => f.severity === "warning");

  return (
    <div className="stack">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1>Requirements graph</h1>
          <p className="muted">
            Every node cites the exact source text it was extracted from. Review and decide each
            proposal, resolve any blocker findings, then freeze an immutable baseline.
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <button type="button" className="btn btn-primary" disabled={freezing} onClick={freeze}>
            {freezing ? "Freezing…" : "Freeze baseline"}
          </button>
          {pendingCount > 0 ? (
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              {pendingCount} proposal(s) awaiting review
            </p>
          ) : null}
        </div>
      </div>

      {freezeError ? <p className="callout callout-blocker">{freezeError}</p> : null}

      {(blockers.length > 0 || warnings.length > 0) && (
        <div className="panel">
          <div className="panel-header">
            <h2>Findings</h2>
          </div>
          <div className="panel-body stack">
            {blockers.map((f) => (
              <div
                key={f.id}
                className="callout callout-blocker"
                style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
              >
                <span>
                  <strong>Blocker · {f.ruleId}</strong> — {f.message}
                </span>
                {!f.acknowledged && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busyId === f.id}
                    onClick={() => acknowledge(f.id)}
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            ))}
            {warnings.map((f) => (
              <div key={f.id} className="callout callout-warning">
                <strong>Warning · {f.ruleId}</strong> — {f.message}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <h2>Requirement nodes ({graph.nodes.length})</h2>
          {pendingNodes.length > 0 ? (
            <button
              type="button"
              className="btn btn-sm btn-approve"
              disabled={bulkBusy === "nodes"}
              onClick={approveAllNodes}
            >
              {bulkBusy === "nodes" ? "Approving…" : `Approve all ${pendingNodes.length} proposed`}
            </button>
          ) : null}
        </div>
        {graph.nodes.length === 0 ? (
          <EmptyState>No requirements yet — import a source to get started.</EmptyState>
        ) : (
          <div className="panel-body tight">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 150 }}>Kind</th>
                  <th>Label &amp; citation</th>
                  <th style={{ width: 100 }}>Status</th>
                  <th style={{ width: 160 }}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {graph.nodes.map((node) => {
                  const quote = citationFor(node);
                  return (
                    <tr key={node.id}>
                      <td>
                        <NodeKindBadge kind={node.kind} />
                      </td>
                      <td>
                        <div>{node.label}</div>
                        {quote ? (
                          <div className="document-pane" style={{ fontSize: 13, marginTop: 4 }}>
                            <span className="evidence-span">{quote}</span>
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <StatusPill status={node.status} />
                      </td>
                      <td>
                        {node.status === "proposed" ? (
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-approve"
                              disabled={busyId === node.id || bulkBusy === "nodes"}
                              onClick={() => decideNode(node.id, "approved")}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-reject"
                              disabled={busyId === node.id || bulkBusy === "nodes"}
                              onClick={() => decideNode(node.id, "rejected")}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Relations ({graph.edges.length})</h2>
          {pendingEdges.length > 0 ? (
            <button
              type="button"
              className="btn btn-sm btn-approve"
              disabled={bulkBusy === "edges"}
              onClick={approveAllEdges}
            >
              {bulkBusy === "edges" ? "Approving…" : `Approve all ${pendingEdges.length} proposed`}
            </button>
          ) : null}
        </div>
        {graph.edges.length === 0 ? (
          <EmptyState>No relations yet.</EmptyState>
        ) : (
          <div className="panel-body tight">
            <table>
              <thead>
                <tr>
                  <th>From</th>
                  <th style={{ width: 140 }}>Relation</th>
                  <th>To</th>
                  <th style={{ width: 100 }}>Status</th>
                  <th style={{ width: 160 }}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {graph.edges.map((edge) => {
                  const fromNode = graph.nodes.find((n) => n.id === edge.from);
                  const toNode = graph.nodes.find((n) => n.id === edge.to);
                  return (
                    <tr key={edge.id}>
                      <td>{fromNode?.label ?? edge.from}</td>
                      <td className="node-kind">{edge.relation}</td>
                      <td>{toNode?.label ?? edge.to}</td>
                      <td>
                        <StatusPill status={edge.status} />
                      </td>
                      <td>
                        {edge.status === "proposed" ? (
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-approve"
                              disabled={busyId === edge.id || bulkBusy === "edges"}
                              onClick={() => decideEdge(edge.id, "approved")}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-reject"
                              disabled={busyId === edge.id || bulkBusy === "edges"}
                              onClick={() => decideEdge(edge.id, "rejected")}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
