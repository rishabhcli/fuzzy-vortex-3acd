import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO_ROOT = path.resolve(HERE, "..");

async function probeDuration(file: string): Promise<number> {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    file,
  ]);
  return Number(stdout.trim());
}

interface SceneMark {
  scene: string;
  atMs: number;
}

interface TimelineScene {
  id: string;
  kind: "title" | "footage" | "chart" | "closing";
  narrationFile: string | null;
  narrationSeconds: number;
  footageStartSeconds: number | null;
  footageEndSeconds: number | null;
  footageSeconds: number;
  paddingSeconds: number;
  durationSeconds: number;
}

const FPS = 30;

async function main(): Promise<void> {
  const marksRaw = await readFile(path.join(DEMO_ROOT, "capture/scene-marks.json"), "utf-8");
  const marks = JSON.parse(marksRaw) as SceneMark[];
  const markByName = new Map(marks.map((m) => [m.scene, m.atMs]));

  function footageRange(startKey: string, endKey: string): [number, number] {
    const start = markByName.get(startKey);
    const end = markByName.get(endKey);
    if (start === undefined || end === undefined) {
      throw new Error(`Missing scene marks for ${startKey}/${endKey}`);
    }
    return [start / 1000, end / 1000];
  }

  const narrationDir = path.join(DEMO_ROOT, "audio/narration");
  const narrationSeconds = new Map<string, number>();
  for (const id of ["01", "02", "03", "04", "05", "06", "07", "08"]) {
    const file = path.join(narrationDir, `scene_${id}.wav`);
    narrationSeconds.set(`scene_${id}`, await probeDuration(file));
  }

  const scenes: TimelineScene[] = [];

  function addScene(input: {
    id: string;
    kind: TimelineScene["kind"];
    narrationKey: string | null;
    footageKeys?: [string, string];
    padding: number;
  }): void {
    const narrationSecondsValue = input.narrationKey
      ? (narrationSeconds.get(input.narrationKey) ?? 0)
      : 0;
    let footageStart: number | null = null;
    let footageEnd: number | null = null;
    let footageSecondsValue = 0;
    if (input.footageKeys) {
      const [start, end] = footageRange(input.footageKeys[0], input.footageKeys[1]);
      footageStart = start;
      footageEnd = end;
      footageSecondsValue = end - start;
    }
    const durationSeconds = Math.max(narrationSecondsValue, footageSecondsValue) + input.padding;
    scenes.push({
      id: input.id,
      kind: input.kind,
      narrationFile: input.narrationKey ? `scene_${input.narrationKey.split("_")[1]}.wav` : null,
      narrationSeconds: narrationSecondsValue,
      footageStartSeconds: footageStart,
      footageEndSeconds: footageEnd,
      footageSeconds: footageSecondsValue,
      paddingSeconds: input.padding,
      durationSeconds,
    });
  }

  addScene({ id: "scene_01_problem", kind: "title", narrationKey: "scene_01", padding: 1.5 });
  addScene({
    id: "scene_02_import",
    kind: "footage",
    narrationKey: "scene_02",
    footageKeys: ["scene_02_import_start", "scene_02_import_end"],
    padding: 0.5,
  });
  addScene({
    id: "scene_03_review_freeze",
    kind: "footage",
    narrationKey: "scene_03",
    footageKeys: ["scene_03_review_start", "scene_03_review_end"],
    padding: 0.5,
  });
  addScene({
    id: "scene_04_sso_analysis",
    kind: "footage",
    narrationKey: "scene_04",
    footageKeys: ["scene_04_analysis_start", "scene_04_analysis_end"],
    padding: 0.5,
  });
  addScene({
    id: "scene_05_artifact",
    kind: "footage",
    narrationKey: "scene_05",
    footageKeys: ["scene_05_artifact_start", "scene_05_artifact_end"],
    padding: 0.5,
  });
  addScene({
    id: "scene_06_baseline_v2",
    kind: "footage",
    narrationKey: "scene_06",
    footageKeys: ["scene_06_baseline_v2_start", "scene_06_baseline_v2_end"],
    padding: 0.5,
  });
  addScene({ id: "scene_07_evaluation", kind: "chart", narrationKey: "scene_07", padding: 1.5 });
  addScene({
    id: "scene_08_limitation_close",
    kind: "closing",
    narrationKey: "scene_08",
    padding: 2.0,
  });

  let cursor = 0;
  const withOffsets = scenes.map((s) => {
    const startSeconds = cursor;
    cursor += s.durationSeconds;
    return {
      ...s,
      startSeconds,
      startFrame: Math.round(startSeconds * FPS),
      durationFrames: Math.round(s.durationSeconds * FPS),
    };
  });

  const totalSeconds = cursor;
  const output = {
    fps: FPS,
    width: 1920,
    height: 1080,
    totalSeconds,
    totalFrames: Math.round(totalSeconds * FPS),
    captureFile: "capture/page@c5c0ced685ebcef03e1bf8e453b50d0a.webm",
    scenes: withOffsets,
  };

  const outDir = path.join(DEMO_ROOT, "animation/src");
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "timeline-data.json"), JSON.stringify(output, null, 2));

  console.log(
    `Total video duration: ${totalSeconds.toFixed(2)}s (${output.totalFrames} frames @ ${FPS}fps)`,
  );
  for (const s of withOffsets) {
    console.log(
      `  ${s.id}: start=${s.startSeconds.toFixed(2)}s duration=${s.durationSeconds.toFixed(2)}s`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
