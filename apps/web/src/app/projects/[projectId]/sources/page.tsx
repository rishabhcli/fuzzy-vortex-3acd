"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { IngestSourceResult, SourceVersionRow } from "@/lib/types";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonPanel } from "@/components/Skeleton";
import { IdChip } from "@/components/IdChip";

const KINDS = [
  { value: "sow", label: "Statement of work" },
  { value: "email", label: "Email" },
  { value: "message", label: "Message / note" },
  { value: "meeting_note", label: "Meeting note" },
  { value: "other", label: "Other" },
];

function bufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] as number);
  return btoa(binary);
}

export default function SourcesPage() {
  const params = useParams<{ projectId: string }>();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sources, setSources] = useState<SourceVersionRow[] | null>(null);
  const [kind, setKind] = useState("sow");
  const [filename, setFilename] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<IngestSourceResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    api
      .listSources(params.projectId)
      .then(setSources)
      .catch(() => setSources([]));
  }, [params.projectId]);

  useEffect(() => refresh(), [refresh]);

  async function submitPastedText() {
    if (!pastedText.trim()) return;
    setPending(true);
    setError(null);
    try {
      const contentBase64 = bufferToBase64(
        new TextEncoder().encode(pastedText).buffer as ArrayBuffer,
      );
      const name = filename.trim() || `${kind}-${Date.now()}.txt`;
      const ingestResult = await api.ingestSource(params.projectId, {
        kind,
        filename: name,
        mimeType: "text/plain",
        contentBase64,
      });
      setResult(ingestResult);
      setPastedText("");
      setFilename("");
      refresh();
    } catch {
      setError("Import failed. Check the API server logs.");
    } finally {
      setPending(false);
    }
  }

  async function submitFile(file: File) {
    setPending(true);
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const ingestResult = await api.ingestSource(params.projectId, {
        kind,
        filename: file.name,
        mimeType: file.type || "text/plain",
        contentBase64: bufferToBase64(buffer),
      });
      setResult(ingestResult);
      refresh();
    } catch {
      setError("Import failed. Check the API server logs.");
    } finally {
      setPending(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="stack">
      <div>
        <h1>Sources</h1>
        <p className="muted">
          Import a statement of work, follow-up email, or note. Every source is stored immutably
          with a content hash — later versions of the same document never overwrite the original.
        </p>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Import a source</h2>
        </div>
        <div className="panel-body stack">
          <div style={{ display: "flex", gap: "var(--space-4)" }}>
            <div style={{ flex: "0 0 220px" }}>
              <label htmlFor="kind">Source type</label>
              <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="filename">File name</label>
              <input
                id="filename"
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="sow.txt"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pastedText">Paste document text</label>
            <textarea
              id="pastedText"
              rows={10}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste the SOW, email, or note text here…"
            />
          </div>

          <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending || !pastedText.trim()}
              onClick={submitPastedText}
            >
              {pending ? "Importing…" : "Import pasted text"}
            </button>
            <span className="muted" style={{ fontSize: 13 }}>
              or
            </span>
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => fileInputRef.current?.click()}
            >
              Upload a file (.txt or .pdf)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.pdf,text/plain,application/pdf"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void submitFile(file);
              }}
            />
          </div>

          {error ? <p className="callout callout-blocker">{error}</p> : null}

          {result ? (
            <div className="callout callout-info stack">
              <p style={{ margin: 0 }}>
                Imported <strong>{result.sourceVersion.originalFilename}</strong> — proposed{" "}
                <strong>{result.proposedNodeCount}</strong> requirement node(s) and{" "}
                <strong>{result.proposedEdgeCount}</strong> relation(s) for review.
              </p>
              {result.sourceVersion.qualityWarnings.length > 0 ? (
                <p style={{ margin: 0 }}>
                  <span className="pill pill-ambiguous">quality warning</span>{" "}
                  {result.sourceVersion.qualityWarnings.map((w) => w.message).join(" ")}
                </p>
              ) : null}
              <button
                type="button"
                className="btn btn-approve"
                onClick={() => router.push(`/projects/${params.projectId}/graph`)}
              >
                Review requirements graph →
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {sources === null ? (
        <SkeletonPanel lines={3} />
      ) : (
        <div className="panel">
          <div className="panel-header">
            <h2>Imported sources</h2>
          </div>
          {sources.length === 0 ? (
            <EmptyState>No sources imported yet.</EmptyState>
          ) : (
            <div className="panel-body tight">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Kind</th>
                    <th>Version</th>
                    <th>SHA-256</th>
                    <th>Imported</th>
                    <th>Quality</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map((s) => (
                    <tr key={s.id}>
                      <td>{s.title}</td>
                      <td className="node-kind">{s.kind}</td>
                      <td>v{s.versionNumber}</td>
                      <td>
                        <IdChip value={s.sha256} prefixChars={12} />
                      </td>
                      <td className="muted">{new Date(s.importedAt).toLocaleString()}</td>
                      <td>
                        {s.qualityWarnings.length === 0 ? (
                          <span className="pill pill-approved">clean</span>
                        ) : (
                          <span className="pill pill-ambiguous">
                            {s.qualityWarnings.length} warning(s)
                          </span>
                        )}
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
