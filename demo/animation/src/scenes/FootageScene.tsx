import React from "react";
import {
  Freeze,
  OffthreadVideo,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, fontUi } from "../tokens";
import type { TimelineScene } from "../timeline-types";

interface Props {
  scene: TimelineScene;
  captureFile: string;
  onScreenText: string[];
}

export const FootageScene: React.FC<Props> = ({ scene, captureFile, onScreenText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const trimBefore = Math.round((scene.footageStartSeconds ?? 0) * fps);
  const footageDurationFrames = Math.round(scene.footageSeconds * fps);
  const trimAfter = trimBefore + footageDurationFrames;

  const labelOpacity = interpolate(
    frame,
    [8, 24, scene.durationFrames - 20, scene.durationFrames - 4],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return (
    <div style={{ width: "100%", height: "100%", background: COLORS.ink, position: "relative" }}>
      <Freeze frame={footageDurationFrames - 1} active={(f) => f >= footageDurationFrames}>
        <OffthreadVideo
          src={staticFile(captureFile)}
          trimBefore={trimBefore}
          trimAfter={trimAfter}
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </Freeze>

      {onScreenText.length > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 64,
            bottom: 64,
            opacity: labelOpacity,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          {onScreenText.map((line) => (
            <div
              key={line}
              style={{
                fontFamily: fontUi,
                fontSize: 30,
                fontWeight: 600,
                color: COLORS.panel,
                background: "rgba(27,36,48,0.82)",
                padding: "10px 18px",
                borderLeft: `4px solid ${COLORS.evidence}`,
                width: "fit-content",
              }}
            >
              {line}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
