"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonPanel } from "@/components/Skeleton";
import { IdChip } from "@/components/IdChip";

export default function HomePage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);
  const [newProjectName, setNewProjectName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api
      .me()
      .then((me) => {
        setActorId(me.actorId);
        return api.listProjects();
      })
      .then(setProjects)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          router.push("/login");
        }
      });
  }, [router]);

  async function createProject() {
    if (!newProjectName.trim()) return;
    setCreating(true);
    try {
      const project = await api.createProject(newProjectName.trim());
      router.push(`/projects/${project.id}/sources`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span className="brand-mark" aria-hidden />
          ScopeSignal
        </div>
        <div className="top-bar-meta">{actorId ? <span>Signed in as {actorId}</span> : null}</div>
      </header>

      <main className="container">
        <div className="stack" style={{ maxWidth: 720, margin: "0 auto" }}>
          <div>
            <h1>Projects</h1>
            <p className="muted">
              Import a statement of work, freeze an evidence-backed baseline, then classify later
              requests against it.
            </p>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2>New project</h2>
            </div>
            <div className="panel-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void createProject();
                }}
                style={{ display: "flex", gap: "var(--space-3)", alignItems: "flex-end" }}
              >
                <div style={{ flex: 1 }}>
                  <label htmlFor="projectName">Project name</label>
                  <input
                    id="projectName"
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="e.g. Riverstone Analytics Portal"
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating || !newProjectName.trim()}
                >
                  Create project
                </button>
              </form>
            </div>
          </div>

          {projects === null ? (
            <SkeletonPanel lines={3} />
          ) : (
            <div className="panel">
              <div className="panel-header">
                <h2>Your projects</h2>
              </div>
              {projects.length === 0 ? (
                <EmptyState>No projects yet. Create one above to get started.</EmptyState>
              ) : (
                <div className="panel-body tight">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Project ID</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {projects.map((project) => (
                        <tr key={project.id}>
                          <td>{project.name}</td>
                          <td>
                            <IdChip value={project.id} />
                          </td>
                          <td>
                            <a className="btn btn-sm" href={`/projects/${project.id}/sources`}>
                              Open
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
      </main>
    </div>
  );
}
