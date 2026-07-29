export function CodePillRow({ codes }: { codes: string[] }) {
  if (codes.length === 0) return <span className="muted">none</span>;
  return (
    <div className="pill-row">
      {codes.map((code) => (
        <span key={code} className="pill pill-neutral pill-code">
          {code}
        </span>
      ))}
    </div>
  );
}
