import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, fontDocument, fontUi } from "../tokens";

const LIMITATIONS = [
  "Running in FIXTURE mode today — no live model key in this environment.",
  "Practitioner testing: not yet conducted.",
  "Not legal advice.",
];

export const ClosingCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // Fades the content out, never the background - so the final frame
  // resolves to the dark navy card color, not a literal black frame.
  const fadeOut = interpolate(frame, [durationInFrames - 20, durationInFrames - 2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: COLORS.ink,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 14,
          alignItems: "flex-start",
          opacity: fadeOut,
        }}
      >
        {LIMITATIONS.map((line, i) => {
          const start = 6 + i * 14;
          const opacity = interpolate(frame, [start, start + 12], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={line}
              style={{
                opacity,
                fontFamily: fontUi,
                fontSize: 26,
                color: "#c7cbd1",
                borderLeft: `3px solid ${COLORS.blocker}`,
                paddingLeft: 16,
              }}
            >
              {line}
            </div>
          );
        })}
      </div>

      <div
        style={{
          opacity:
            interpolate(frame, [56, 74], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }) * fadeOut,
          display: "flex",
          alignItems: "baseline",
          gap: 14,
          marginTop: 20,
        }}
      >
        <div style={{ width: 16, height: 16, borderRadius: "50%", background: COLORS.evidence }} />
        <div
          style={{ fontFamily: fontDocument, fontSize: 64, fontWeight: 600, color: COLORS.panel }}
        >
          ScopeSignal
        </div>
      </div>
    </div>
  );
};
