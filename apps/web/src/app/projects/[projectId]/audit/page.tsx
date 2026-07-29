"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import type { AuditEventRow } from "@/lib/types";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonPanel } from "@/components/Skeleton";
import { IdChip } from "@/components/IdChip";

export default function AuditPage() {
  const params = useParams<{ projectId: string }>();
  const [events, setEvents] = useState<AuditEventRow[] | null>(null);

  useEffect(() => {
    api
      .listAudit(params.projectId)
      .then(setEvents)
      .catch(() => setEvents([]));
  }, [params.projectId]);

  return (
    <div className="stack">
      <div>
        <h1>Audit trail</h1>
        <p className="muted">
          Append-only. Every decision, freeze, and classification is recorded here.
        </p>
      </div>

      {events === null ? (
        <SkeletonPanel lines={5} />
      ) : (
        <div className="panel">
          {events.length === 0 ? (
            <EmptyState>No activity yet.</EmptyState>
          ) : (
            <div className="panel-body tight">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 190 }}>When</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th className="mono">Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td className="muted">{new Date(e.createdAt).toLocaleString()}</td>
                      <td>{e.action.replace(/_/g, " ")}</td>
                      <td>
                        <span className="node-kind">{e.entityType}</span>{" "}
                        <IdChip value={e.entityId} />
                      </td>
                      <td className="mono">{e.actorId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
