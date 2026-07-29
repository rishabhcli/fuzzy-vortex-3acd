"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

const DEMO_PERSONAS = [
  { actorId: "actor_reviewer", displayName: "Dana (Delivery Lead)" },
  { actorId: "actor_pm", displayName: "Sam (Project Manager)" },
];

export default function LoginPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(actorId: string, name: string) {
    setPending(true);
    setError(null);
    try {
      await api.login(actorId, name);
      router.push("/");
      router.refresh();
    } catch {
      setError("Could not sign in. Check that the API server is running.");
      setPending(false);
    }
  }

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
        <div
          className="brand"
          style={{ marginBottom: "var(--space-6)", justifyContent: "center" }}
        >
          <span className="brand-mark" aria-hidden />
          ScopeSignal
        </div>

        <div className="panel">
          <div className="panel-header">
            <h1>Sign in</h1>
          </div>
          <div className="panel-body stack">
            <p className="muted" style={{ fontSize: 13 }}>
              Demo sign-in only — this identifies which reviewer is acting, it is not a production
              authentication system. Swap in a real identity provider before handling real client
              data.
            </p>

            <div className="stack">
              {DEMO_PERSONAS.map((persona) => (
                <button
                  key={persona.actorId}
                  type="button"
                  className="btn"
                  style={{ width: "100%", justifyContent: "flex-start" }}
                  disabled={pending}
                  onClick={() => signIn(persona.actorId, persona.displayName)}
                >
                  Continue as {persona.displayName}
                </button>
              ))}
            </div>

            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!displayName.trim()) return;
                const actorId = `actor_${displayName
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "_")}`;
                void signIn(actorId, displayName.trim());
              }}
            >
              <div>
                <label htmlFor="displayName">Or enter a name</label>
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={pending || !displayName.trim()}
              >
                Continue
              </button>
            </form>

            {error ? <p className="callout callout-blocker">{error}</p> : null}
          </div>
        </div>
      </div>
    </main>
  );
}
