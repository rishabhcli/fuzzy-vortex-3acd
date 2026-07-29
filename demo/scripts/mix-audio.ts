import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { Timeline } from "../animation/src/timeline-types.js";

const execFileAsync = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO_ROOT = path.resolve(HERE, "..");

const DUCK_DB = -14; // matches demo.yaml audio.music.duck_under_narration_db

async function run(args: string[]): Promise<void> {
  await execFileAsync("ffmpeg", ["-y", ...args], { maxBuffer: 1024 * 1024 * 64 });
}

async function main(): Promise<void> {
  const timeline = JSON.parse(
    await readFile(path.join(DEMO_ROOT, "animation/src/timeline-data.json"), "utf-8"),
  ) as Timeline;
  const narrationDir = path.join(DEMO_ROOT, "audio/narration");
  const mixDir = path.join(DEMO_ROOT, "audio/mix");
  const totalSeconds = timeline.totalSeconds;

  const narrationScenes = timeline.scenes.filter((s) => s.narrationFile);

  // --- 1. Narration-only stem: each clip delayed to its scene start, mixed, padded to total length. ---
  const narrationInputs: string[] = [];
  const delayFilters: string[] = [];
  narrationScenes.forEach((scene, i) => {
    narrationInputs.push("-i", path.join(narrationDir, scene.narrationFile as string));
    const delayMs = Math.round(scene.startSeconds * 1000);
    delayFilters.push(`[${i}:a]adelay=${delayMs}|${delayMs}[n${i}]`);
  });
  const mixLabels = narrationScenes.map((_, i) => `[n${i}]`).join("");
  const narrationFilter =
    `${delayFilters.join(";")};${mixLabels}amix=inputs=${narrationScenes.length}:duration=longest:normalize=0[nmix];` +
    `[nmix]apad,atrim=0:${totalSeconds}[nout]`;

  await run([
    ...narrationInputs,
    "-filter_complex",
    narrationFilter,
    "-map",
    "[nout]",
    path.join(mixDir, "narration-only.wav"),
  ]);
  console.log("Wrote narration-only.wav");

  // --- 2. Music stem: trim to total length, then duck under every narration window. ---
  const duckFilters = narrationScenes
    .map((scene, i) => {
      const start = scene.startSeconds;
      const end = scene.startSeconds + scene.narrationSeconds;
      const label = i === 0 ? "[m0]" : `[m${i}]`;
      const nextLabel = `[m${i + 1}]`;
      return `${label}volume=enable='between(t,${start},${end})':volume=${DUCK_DB}dB${nextLabel}`;
    })
    .join(";");

  await run([
    "-i",
    path.join(DEMO_ROOT, "audio/music/track.wav"),
    "-filter_complex",
    `[0:a]atrim=0:${totalSeconds},asplit=1[m0];${duckFilters}`,
    "-map",
    `[m${narrationScenes.length}]`,
    path.join(mixDir, "music-ducked.wav"),
  ]);
  console.log("Wrote music-ducked.wav");

  await run([
    "-i",
    path.join(DEMO_ROOT, "audio/music/track.wav"),
    "-filter_complex",
    `[0:a]atrim=0:${totalSeconds}[mout]`,
    "-map",
    "[mout]",
    path.join(mixDir, "music-only.wav"),
  ]);
  console.log("Wrote music-only.wav (unducked reference stem)");

  // --- 3. Combine narration + ducked music, then loudness-normalize to -16 LUFS / -1 dBTP. ---
  await run([
    "-i",
    path.join(mixDir, "narration-only.wav"),
    "-i",
    path.join(mixDir, "music-ducked.wav"),
    "-filter_complex",
    "[0:a][1:a]amix=inputs=2:duration=longest:normalize=0[premix];" +
      "[premix]loudnorm=I=-16:TP=-1:LRA=11:print_format=summary[out]",
    "-map",
    "[out]",
    path.join(mixDir, "final-mix.wav"),
  ]);
  console.log("Wrote final-mix.wav");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
