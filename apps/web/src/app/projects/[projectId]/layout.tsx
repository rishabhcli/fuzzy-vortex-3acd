"use client";

import { useEffect, useState } from "react";
import { usePathname, useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { IdChip } from "@/components/IdChip";
import { ActorMenu } from "@/components/ActorMenu";

const TABS = [
  { segment: "sources", label: "Sources" },
  { segment: "graph", label: "Requirements graph" },
  { segment: "baseline", label: "Baseline" },
  { segment: "changes", label: "Change requests" },
  { segment: "audit", label: "Audit trail" },
];

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    api
      .me()
      .then((me) => {
        setActorId(me.actorId);
        return api.getProject(params.projectId);
      })
      .then(setProject)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) router.push("/login");
      });
  }, [params.projectId, router]);

  useEffect(() => setNavOpen(false), [pathname]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <Link
            href="/"
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: "var(--space-2)",
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <span className="brand-mark" aria-hidden />
            ScopeSignal
          </Link>
          <span
            className="muted"
            style={{ fontFamily: "var(--font-ui)", fontSize: 14, fontWeight: 500 }}
          >
            /{" "}
            {project?.name ?? (
              <span
                className="skeleton skeleton-line"
                style={{ display: "inline-block", width: 120, height: 12, verticalAlign: "middle" }}
              />
            )}
          </span>
        </div>
        <div className="top-bar-meta">
          <IdChip value={params.projectId} />
          {actorId ? <ActorMenu actorId={actorId} /> : null}
          <button
            type="button"
            className="nav-toggle"
            aria-label="Toggle section navigation"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((o) => !o)}
          >
            <span aria-hidden>☰</span>
          </button>
        </div>
      </header>

      <nav className={`project-nav${navOpen ? " is-open" : ""}`} aria-label="Project sections">
        {TABS.map((tab) => {
          const href = `/projects/${params.projectId}/${tab.segment}`;
          const active = pathname?.startsWith(href);
          return (
            <Link key={tab.segment} href={href} className={active ? "active" : ""}>
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <main className="container">{children}</main>
    </div>
  );
}
