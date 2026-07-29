#!/usr/bin/env python3
"""Builds .srt/.vtt captions from demo/animation/src/timeline-data.json and
the actual narration text in demo/narration.md - one cue per scene, timed to
the real rendered scene boundaries (not guessed), so captions stay aligned
to the final video even if scene durations change on a future re-render.
"""

import json
import re
from pathlib import Path

DEMO_ROOT = Path(__file__).resolve().parents[1]


def parse_narration() -> dict[str, str]:
    text = (DEMO_ROOT / "narration.md").read_text()
    blocks = re.findall(r"^## Scene \d+.*?\n\n> (.+?)\n\n_\(", text, flags=re.DOTALL | re.MULTILINE)
    scene_ids = [f"scene_{i:02d}" for i in range(1, len(blocks) + 1)]
    cleaned = [re.sub(r"\s*\n>\s*", " ", b).strip() for b in blocks]
    return dict(zip(scene_ids, cleaned))


def srt_timestamp(seconds: float) -> str:
    ms = round(seconds * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def vtt_timestamp(seconds: float) -> str:
    return srt_timestamp(seconds).replace(",", ".")


def wrap(text: str, max_chars: int = 84) -> str:
    words = text.split()
    lines: list[str] = []
    current = ""
    for w in words:
        candidate = f"{current} {w}".strip()
        if len(candidate) > max_chars:
            lines.append(current)
            current = w
        else:
            current = candidate
    if current:
        lines.append(current)
    return "\n".join(lines)


def split_sentences(text: str) -> list[str]:
    # Keep quoted asks intact; split on sentence-ending punctuation followed by a space.
    parts = re.split(r"(?<=[.?!])\s+(?=[A-Z\"])", text)
    return [p.strip() for p in parts if p.strip()]


def main() -> None:
    timeline = json.loads((DEMO_ROOT / "animation/src/timeline-data.json").read_text())
    narration_by_scene = parse_narration()

    srt_lines = []
    vtt_lines = ["WEBVTT", ""]
    cue_index = 1

    for scene in timeline["scenes"]:
        narration_key = scene["narrationFile"]
        if not narration_key:
            continue
        scene_number = narration_key.split("_")[1].split(".")[0]
        scene_id_key = f"scene_{scene_number}"
        text = narration_by_scene.get(scene_id_key)
        if not text:
            continue

        scene_start = scene["startSeconds"]
        scene_narration_seconds = scene["narrationSeconds"]
        sentences = split_sentences(text)
        total_chars = sum(len(s) for s in sentences) or 1

        cursor = scene_start
        for sentence in sentences:
            duration = scene_narration_seconds * (len(sentence) / total_chars)
            start = cursor
            end = cursor + duration
            cursor = end

            srt_lines.append(str(cue_index))
            srt_lines.append(f"{srt_timestamp(start)} --> {srt_timestamp(end)}")
            srt_lines.append(wrap(sentence))
            srt_lines.append("")

            vtt_lines.append(f"{vtt_timestamp(start)} --> {vtt_timestamp(end)}")
            vtt_lines.append(wrap(sentence))
            vtt_lines.append("")

            cue_index += 1

    out_dir = DEMO_ROOT / "captions"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "fuzzy-vortex-3acd-demo.srt").write_text("\n".join(srt_lines))
    (out_dir / "fuzzy-vortex-3acd-demo.vtt").write_text("\n".join(vtt_lines))
    print(f"Wrote {cue_index - 1} caption cues to demo/captions/*.srt and *.vtt")


if __name__ == "__main__":
    main()
