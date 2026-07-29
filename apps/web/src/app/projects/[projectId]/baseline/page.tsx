"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import type { BaselineVersion, GraphResponse } from "@/lib/types";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonLine, SkeletonPanel } from "@/components/Skeleton";
import { IdChip } from "@/components/IdChip";

function IdList({ ids, labelById }: { ids: string[]; labelById: Map<string, string> }) {
  if (ids.length === 0) return <span className="muted">none</span>;
  return (
    <ul style={{ margin: 0, paddingLeft: 18 }}>
      {ids.map((id) => (
        <li key={id}>{labelById.get(id) ?? id}</li>
      ))}
    </ul>
  );
}

export default function BaselinePage() {
  const params = useParams<{ projectId: string }>();
  const [baseline, setBaseline] = useState<BaselineVersion | null | undefined>(undefined);
  const [graph, setGraph] = useState<GraphResponse | null>(null);

  useEffect(() => {
    api.getLatestBaseline(params.projectId).then((r) => setBaseline(r.latest));
    api
      .getGraph(params.projectId)
      .then(setGraph)
      .catch(() => setGraph(null));
  }, [params.projectId]);

  const labelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of graph?.nodes ?? []) map.set(n.id, `${n.kind}: ${n.label}`);
    for (const e of graph?.edges ?? []) map.set(e.id, `${e.relation}`);
    return map;
  }, [graph]);

  if (baseline === undefined) {
    return (
      <div className="stack">
        <SkeletonLine width={200} />
        <SkeletonPanel lines={3} />
      </div>
    );
  }

  if (baseline === null) {
    return (
      <div className="panel">
        <EmptyState>
          No baseline has been frozen yet. Approve the proposed requirements on the{" "}
          <a href={`/projects/${params.projectId}/graph`}>graph review</a> screen, then freeze
          baseline v1.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="stack">
      <div>
        <h1>Baseline v{baseline.versionNumber}</h1>
        <p className="muted">
          Immutable once frozen — a new source import never changes this version; it only creates
          proposals for a successor baseline.
        </p>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Summary</h2>
        </div>
        <div
          className="panel-body"
          style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-4)" }}
        >
          <div>
            <h3>Frozen</h3>
            <p>{new Date(baseline.frozenAt).toLocaleString()}</p>
          </div>
          <div>
            <h3>Frozen by</h3>
            <p className="mono">{baseline.frozenByActorId}</p>
          </div>
          <div>
            <h3>Parent baseline</h3>
            <p className="mono">{baseline.parentBaselineId ?? "none (v1)"}</p>
          </div>
          <div>
            <h3>Approved nodes</h3>
            <p>{baseline.approvedNodeVersionIds.length}</p>
          </div>
          <div>
            <h3>Approved relations</h3>
            <p>{baseline.approvedEdgeVersionIds.length}</p>
          </div>
          <div>
            <h3>Acknowledged warnings</h3>
            <p>{baseline.acknowledgedWarningIds.length}</p>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Diff vs. parent</h2>
        </div>
        <div
          className="panel-body"
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-5)" }}
        >
          <div>
            <h3>Added nodes</h3>
            <IdList ids={baseline.diffSummary.addedNodeIds} labelById={labelById} />
          </div>
          <div>
            <h3>Removed nodes</h3>
            <IdList ids={baseline.diffSummary.removedNodeIds} labelById={labelById} />
          </div>
          <div>
            <h3>Added relations</h3>
            <IdList ids={baseline.diffSummary.addedEdgeIds} labelById={labelById} />
          </div>
          <div>
            <h3>Removed relations</h3>
            <IdList ids={baseline.diffSummary.removedEdgeIds} labelById={labelById} />
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Source version hashes</h2>
        </div>
        <div className="panel-body tight">
          <table>
            <thead>
              <tr>
                <th>Source version</th>
                <th>SHA-256</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(baseline.sourceVersionHashes).map(([id, hash]) => (
                <tr key={id}>
                  <td>
                    <IdChip value={id} />
                  </td>
                  <td>
                    <IdChip value={hash} prefixChars={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
