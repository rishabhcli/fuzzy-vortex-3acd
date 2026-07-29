import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, fontMono, fontUi } from "../tokens";
import evalResults from "../../../../eval/report/results.json" with { type: "json" };

interface Bar {
  label: string;
  value: number;
  color: string;
}

const bars: Bar[] = [
  { label: "ScopeSignal", value: evalResults.scopesignal.accuracy, color: COLORS.evidence },
  { label: "Keyword / BM25", value: evalResults.keywordBaseline.accuracy, color: COLORS.muted },
  { label: "Direct chat", value: evalResults.directChatBaseline.accuracy, color: COLORS.blocker },
];

const CHART_HEIGHT = 420;
const BAR_WIDTH = 180;
const GAP = 110;

export const EvalChart: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const headingOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const revealStart = 20;
  const revealDuration = 45;

  const claimOpacity = interpolate(
    frame,
    [
      revealStart + revealDuration + 10,
      revealStart + revealDuration + 25,
      durationInFrames - 15,
      durationInFrames - 5,
    ],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const totalWidth = bars.length * BAR_WIDTH + (bars.length - 1) * GAP;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: COLORS.paper,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 48,
      }}
    >
      <div
        style={{
          opacity: headingOpacity,
          fontFamily: fontUi,
          fontSize: 34,
          fontWeight: 600,
          color: COLORS.ink,
        }}
      >
        50-case evaluation vs. two baselines
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: GAP, height: CHART_HEIGHT }}>
        {bars.map((bar, i) => {
          const barFrame = frame - revealStart - i * 8;
          const grow = interpolate(barFrame, [0, revealDuration], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const height = CHART_HEIGHT * bar.value * grow;
          return (
            <div
              key={bar.label}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}
            >
              <div
                style={{ fontFamily: fontMono, fontSize: 30, fontWeight: 600, color: COLORS.ink }}
              >
                {grow > 0.6 ? `${Math.round(bar.value * 100)}%` : ""}
              </div>
              <div
                style={{
                  width: BAR_WIDTH,
                  height,
                  background: bar.color,
                  borderRadius: 4,
                }}
              />
              <div
                style={{
                  fontFamily: fontUi,
                  fontSize: 22,
                  fontWeight: 600,
                  color: COLORS.inkSoft,
                  width: BAR_WIDTH,
                  textAlign: "center",
                }}
              >
                {bar.label}
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          opacity: claimOpacity,
          fontFamily: fontUi,
          fontSize: 24,
          fontWeight: 600,
          color: COLORS.approved,
          background: COLORS.approvedBg,
          padding: "10px 22px",
          borderRadius: 6,
          width: totalWidth,
          textAlign: "center",
        }}
      >
        {(evalResults.scopesignalOnlyMetrics.unsupportedClaimRate * 100).toFixed(0)}% unsupported
        grounding claims
      </div>
    </div>
  );
};
