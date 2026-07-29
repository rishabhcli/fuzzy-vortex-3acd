"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import type { ChangeRequestDetail, GraphResponse } from "@/lib/types";
import { CodePillRow } from "@/components/CodePill";
import { SkeletonLine, SkeletonPanel } from "@/components/Skeleton";

function LabelPill({ label }: { label: string }) {
  return <span className={`pill pill-${label}`}>{label.replace(/_/g, " ")}</span>;
}

export default function ChangeRequestDetailPage() {
  const params = useParams<{ projectId: string; changeRequestId: string }>();
  const [detail, setDetail] = useState<ChangeRequestDetail | null>(null);
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [editedText, setEditedText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(() => {
    api.getChangeRequest(params.projectId, params.changeRequestId).then((d) => {
      setDetail(d);
      setEditedText(d.artifact?.editedText ?? "");
    });
    api
      .getGraph(params.projectId)
      .then(setGraph)
      .catch(() => setGraph(null));
  }, [params.projectId, params.changeRequestId]);

  useEffect(() => refresh(), [refresh]);

  const nodeLabelById = useMemo(
    () => new Map((graph?.nodes ?? []).map((n) => [n.id, `${n.kind}: ${n.label}`])),
    [graph],
  );
  const evidenceQuoteById = useMemo(
    () => new Map((graph?.evidenceSpans ?? []).map((s) => [s.id, s.quote])),
    [graph],
  );

  async function approve() {
    if (!detail?.artifact) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await api.approveArtifact(params.projectId, detail.artifact.id);
      setNotice(
        result.newProposedNodeIds.length > 0
          ? `Approved. ${result.newProposedNodeIds.length} new requirement(s) proposed for baseline v2 — review them on the Requirements graph screen.`
          : "Approved.",
      );
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!detail?.artifact) return;
    setBusy(true);
    try {
      await api.rejectArtifact(params.projectId, detail.artifact.id);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!detail?.artifact) return;
    setBusy(true);
    try {
      await api.editArtifact(params.projectId, detail.artifact.id, editedText);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!detail) {
    return (
      <div className="stack">
        <SkeletonLine width={220} />
        <SkeletonPanel lines={2} />
        <SkeletonPanel lines={4} />
      </div>
    );
  }
  const { changeRequest, classification, artifact } = detail;

  return (
    <div className="stack">
      <div>
        <h1>Change request</h1>
        <p className="muted">Submitted {new Date(changeRequest.submittedAt).toLocaleString()}</p>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Request</h2>
        </div>
        <div className="panel-body document-pane">{changeRequest.requestText}</div>
      </div>

      {classification ? (
        <div className="panel">
          <div className="panel-header">
            <h2>Classification</h2>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <LabelPill label={classification.label} />
              {classification.isFixtureMode ? (
                <span className="pill pill-fixture">fixture mode</span>
              ) : null}
            </div>
          </div>
          <div className="panel-body stack">
            <div>
              <h3>Reason codes</h3>
              <CodePillRow codes={classification.reasonCodes} />
            </div>
            <div>
              <h3>Material dimensions</h3>
              <CodePillRow codes={classification.materialDimensions} />
            </div>
            <div>
              <h3>Affected baseline requirements</h3>
              {classification.affectedNodeIds.length === 0 ? (
                <p className="muted">none</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {classification.affectedNodeIds.map((id) => (
                    <li key={id}>{nodeLabelById.get(id) ?? id}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3>Cited evidence</h3>
              {classification.citedEvidenceIds.length === 0 ? (
                <p className="muted">none</p>
              ) : (
                <div className="stack">
                  {classification.citedEvidenceIds.map((id) => (
                    <div key={id} className="document-pane" style={{ fontSize: 14 }}>
                      <span className="evidence-span">{evidenceQuoteById.get(id) ?? id}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {classification.topClarification ? (
              <div className="callout callout-warning">
                <strong>Top clarification:</strong> {classification.topClarification}
              </div>
            ) : null}
            <p className="mono" style={{ fontSize: 11 }}>
              model {classification.modelVersion} · prompt {classification.promptVersion} · schema{" "}
              {classification.schemaVersion} · ruleset {classification.rulesetVersion}
            </p>
          </div>
        </div>
      ) : null}

      {artifact ? (
        <div className="panel">
          <div className="panel-header">
            <h2>Draft artifact — {artifact.kind.replace(/_/g, " ")}</h2>
            <span
              className={`pill pill-${artifact.status === "approved" ? "approved" : artifact.status === "rejected" ? "rejected" : "proposed"}`}
            >
              {artifact.status}
            </span>
          </div>
          <div className="panel-body stack">
            <p>{artifact.summary}</p>

            {artifact.proposedAcceptanceTests.length > 0 ? (
              <div>
                <h3>Proposed acceptance tests</h3>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {artifact.proposedAcceptanceTests.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {artifact.openDecisions.length > 0 ? (
              <div>
                <h3>Open decisions (human-only)</h3>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {artifact.openDecisions.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {artifact.rollbackNote ? (
              <div>
                <h3>Rollback note</h3>
                <p>{artifact.rollbackNote}</p>
              </div>
            ) : null}

            <div>
              <label htmlFor="editedText">Edit before approving (optional)</label>
              <textarea
                id="editedText"
                rows={4}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
              />
              <div style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={saveEdit}>
                  Save edit
                </button>
              </div>
            </div>

            {notice ? <p className="callout callout-info">{notice}</p> : null}

            {artifact.status !== "approved" && artifact.status !== "rejected" ? (
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-approve" disabled={busy} onClick={approve}>
                  Approve
                </button>
                <button type="button" className="btn btn-reject" disabled={busy} onClick={reject}>
                  Reject
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
