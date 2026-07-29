export function NodeKindBadge({ kind }: { kind: string }) {
  return (
    <span className="node-kind">
      <span className={`kind-dot kind-dot-${kind}`} aria-hidden />
      {kind}
    </span>
  );
}
