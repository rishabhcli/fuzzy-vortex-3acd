export function SkeletonLine({ width = "100%" }: { width?: string | number }) {
  return <div className="skeleton skeleton-line" style={{ width }} />;
}

/** Loading placeholder shaped like a panel with a header and a few body lines - avoids the
 * jarring layout jump from a bare "Loading…" string to real content. */
export function SkeletonPanel({ lines = 3 }: { lines?: number }) {
  return (
    <div className="panel">
      <div className="panel-header">
        <SkeletonLine width={160} />
      </div>
      <div className="panel-body skeleton-panel">
        {Array.from({ length: lines }).map((_, i) => (
          <SkeletonLine key={i} width={i === lines - 1 ? "60%" : "100%"} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonTableRows({ rows = 3, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }).map((_, c) => (
            <td key={c}>
              <SkeletonLine width={c === 0 ? "70%" : "90%"} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
