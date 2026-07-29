"use client";

import { useState } from "react";

/** A truncated, monospace, click-to-copy identifier - keeps long UUIDs out of the reading flow. */
export function IdChip({ value, prefixChars = 10 }: { value: string; prefixChars?: number }) {
  const [copied, setCopied] = useState(false);
  const short = value.length > prefixChars + 4 ? `${value.slice(0, prefixChars)}…` : value;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) - silently no-op, the chip's
      // title attribute still exposes the full value for manual copy.
    }
  }

  return (
    <button
      type="button"
      className={`id-chip${copied ? " id-chip-copied" : ""}`}
      onClick={copy}
      title={value}
      aria-label={`Copy ID ${value}`}
    >
      <span className="id-chip-value">{short}</span>
      <span aria-hidden>{copied ? "✓" : "⧉"}</span>
    </button>
  );
}
