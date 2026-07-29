export interface TimelineScene {
  id: string;
  kind: "title" | "footage" | "chart" | "closing";
  narrationFile: string | null;
  narrationSeconds: number;
  footageStartSeconds: number | null;
  footageEndSeconds: number | null;
  footageSeconds: number;
  paddingSeconds: number;
  durationSeconds: number;
  startSeconds: number;
  startFrame: number;
  durationFrames: number;
}

export interface Timeline {
  fps: number;
  width: number;
  height: number;
  totalSeconds: number;
  totalFrames: number;
  captureFile: string;
  scenes: TimelineScene[];
}
