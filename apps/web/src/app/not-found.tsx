import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--space-6)",
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div className="brand" style={{ marginBottom: "var(--space-6)", justifyContent: "center" }}>
          <span className="brand-mark" aria-hidden />
          ScopeSignal
        </div>
        <div className="panel">
          <EmptyState
            action={
              <Link href="/" className="btn btn-primary">
                Back to projects
              </Link>
            }
          >
            <h2 style={{ marginBottom: 4 }}>Page not found</h2>
            <p className="muted">
              This URL doesn&apos;t cite any page we can find an evidence span for.
            </p>
          </EmptyState>
        </div>
      </div>
    </main>
  );
}
