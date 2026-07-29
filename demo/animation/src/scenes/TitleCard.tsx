import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, fontDocument, fontUi } from "../tokens";

export const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const dotScale = spring({ frame, fps, config: { damping: 12 } });

  const line1Opacity = interpolate(frame, [10, 26, 60, 76], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const line2Opacity = interpolate(
    frame,
    [76, 92, durationInFrames - 30, durationInFrames - 10],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const wordmarkOpacity = interpolate(
    frame,
    [durationInFrames - 26, durationInFrames - 6],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: COLORS.paper,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 14,
          height: 14,
          borderRadius: "50%",
          background: COLORS.evidence,
          top: "38%",
          transform: `translateY(-50%) scale(${dotScale})`,
        }}
      />

      <div
        style={{ opacity: line1Opacity, position: "absolute", textAlign: "center", maxWidth: 1200 }}
      >
        <div
          style={{ fontFamily: fontDocument, fontSize: 58, color: COLORS.ink, fontStyle: "italic" }}
        >
          "Can we also add enterprise SSO before launch?"
        </div>
      </div>

      <div
        style={{ opacity: line2Opacity, position: "absolute", textAlign: "center", maxWidth: 1100 }}
      >
        <div style={{ fontFamily: fontUi, fontSize: 46, fontWeight: 600, color: COLORS.inkSoft }}>
          Is that already in scope? Or is it a change order?
        </div>
      </div>

      <div
        style={{
          opacity: wordmarkOpacity,
          position: "absolute",
          display: "flex",
          alignItems: "baseline",
          gap: 14,
        }}
      >
        <div style={{ width: 16, height: 16, borderRadius: "50%", background: COLORS.evidence }} />
        <div style={{ fontFamily: fontDocument, fontSize: 72, fontWeight: 600, color: COLORS.ink }}>
          ScopeSignal
        </div>
      </div>
    </div>
  );
};
