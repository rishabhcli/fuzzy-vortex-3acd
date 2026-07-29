import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { ClosingCard } from "./scenes/ClosingCard";
import { EvalChart } from "./scenes/EvalChart";
import { FootageScene } from "./scenes/FootageScene";
import { TitleCard } from "./scenes/TitleCard";
import type { Timeline } from "./timeline-types";

const ON_SCREEN_TEXT: Record<string, string[]> = {
  scene_02_import: ["Immutable source, content-hashed"],
  scene_03_review_freeze: ["Human approval required for every fact"],
  scene_04_sso_analysis: ["OUT OF BASELINE — conflicts_with_exclusion"],
  scene_05_artifact: ["No price / legal / schedule field exists in this schema"],
  scene_06_baseline_v2: ["Baseline v2 — exact diff vs. v1"],
};

export const DemoComposition: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  return (
    <AbsoluteFill>
      <Audio src={staticFile("audio/mix/final-mix.wav")} />

      {timeline.scenes.map((scene) => (
        <Sequence
          key={scene.id}
          from={scene.startFrame}
          durationInFrames={scene.durationFrames}
          name={scene.id}
        >
          {scene.kind === "title" ? <TitleCard /> : null}
          {scene.kind === "footage" ? (
            <FootageScene
              scene={scene}
              captureFile={timeline.captureFile}
              onScreenText={ON_SCREEN_TEXT[scene.id] ?? []}
            />
          ) : null}
          {scene.kind === "chart" ? <EvalChart /> : null}
          {scene.kind === "closing" ? <ClosingCard /> : null}
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
