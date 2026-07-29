import type { ReactNode } from "react";

/** A restrained line-art glyph, not a stock illustration - kept purposefully plain. */
function EmptyGlyph() {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 34 34"
      fill="none"
      className="empty-state-icon"
      aria-hidden
    >
      <rect x="5" y="4" width="20" height="26" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <line x1="9.5" y1="11" x2="20.5" y2="11" stroke="currentColor" strokeWidth="1.6" />
      <line x1="9.5" y1="16" x2="20.5" y2="16" stroke="currentColor" strokeWidth="1.6" />
      <line x1="9.5" y1="21" x2="16" y2="21" stroke="currentColor" strokeWidth="1.6" />
      <circle
        cx="24.5"
        cy="24.5"
        r="6"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <line
        x1="28.7"
        y1="28.7"
        x2="32"
        y2="32"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <EmptyGlyph />
      <div>{children}</div>
      {action ? <div style={{ marginTop: "var(--space-4)" }}>{action}</div> : null}
    </div>
  );
}
