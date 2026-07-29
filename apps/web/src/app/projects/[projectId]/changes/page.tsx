"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { ChangeRequestRow } from "@/lib/types";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonPanel } from "@/components/Skeleton";

export default function ChangesPage() {
  const params = useParams<{ projectId: string }>();
  const router = useRouter();
  const [requests, setRequests] = useState<ChangeRequestRow[] | null>(null);
  const [requestText, setRequestText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    api
      .listChangeRequests(params.projectId)
      .then(setRequests)
      .catch(() => setRequests([]));
  }, [params.projectId]);

  useEffect(() => refresh(), [refresh]);

  async function submit() {
    if (!requestText.trim()) return;
    setPending(true);
    setError(null);
    try {
      const result = await api.submitChangeRequest(params.projectId, requestText.trim());
      router.push(`/projects/${params.projectId}/changes/${result.changeRequestId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(
          "This project has no frozen baseline yet. Freeze one on the Baseline screen first.",
        );
      } else {
        setError("Could not classify this request.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack">
      <div>
        <h1>Change requests</h1>
        <p className="muted">
          Paste a new request — an email, a Slack message, a meeting ask — and ScopeSignal will cite
          the frozen baseline and classify it as included, ambiguous, or out of baseline.
        </p>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Analyze a request</h2>
        </div>
        <div className="panel-body stack">
          <div>
            <label htmlFor="requestText">Request text</label>
            <textarea
              id="requestText"
              rows={6}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              placeholder="e.g. Hi team, before launch we'd also like enterprise SSO for our corporate clients…"
            />
          </div>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending || !requestText.trim()}
              onClick={submit}
            >
              {pending ? "Classifying…" : "Classify against baseline"}
            </button>
          </div>
          {error ? <p className="callout callout-blocker">{error}</p> : null}
        </div>
      </div>

      {requests === null ? (
        <SkeletonPanel lines={3} />
      ) : (
        <div className="panel">
          <div className="panel-header">
            <h2>History</h2>
          </div>
          {requests.length === 0 ? (
            <EmptyState>No change requests analyzed yet.</EmptyState>
          ) : (
            <div className="panel-body tight">
              <table>
                <thead>
                  <tr>
                    <th>Submitted</th>
                    <th>Request</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="muted">{new Date(r.submittedAt).toLocaleString()}</td>
                      <td>
                        {r.requestText.slice(0, 110)}
                        {r.requestText.length > 110 ? "…" : ""}
                      </td>
                      <td>
                        <a
                          className="btn btn-sm"
                          href={`/projects/${params.projectId}/changes/${r.id}`}
                        >
                          View
                        </a>
                      </td>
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
