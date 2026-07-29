# Final video metadata (measured, not asserted)

File: `demo/final/fuzzy-vortex-3acd-demo.mp4`
Measured via `ffprobe`/`ffmpeg loudnorm` on 2026-07-22.

## Container / video

| Property                     | Value                | Requirement                                                 |
| ---------------------------- | -------------------- | ----------------------------------------------------------- |
| Container                    | MP4 (isom)           | ✓                                                           |
| Video codec                  | H.264 (High profile) | ✓                                                           |
| Resolution                   | 1920x1080            | ✓                                                           |
| Frame rate                   | 30/1                 | ✓                                                           |
| Pixel format                 | yuv420p              | ✓                                                           |
| Color range                  | tv (limited)         | ✓                                                           |
| Duration                     | 160.92s (2:41)       | ≤ 5:00 hard limit, well clear of the "≥5s below limit" rule |
| File size                    | 16.4 MB              | —                                                           |
| faststart (moov before mdat) | yes                  | ✓ web-optimized                                             |

## Audio

| Property            | Value       | Requirement                                     |
| ------------------- | ----------- | ----------------------------------------------- |
| Codec               | AAC-LC      | ✓                                               |
| Sample rate         | 48000 Hz    | —                                               |
| Channels            | 2 (stereo)  | ✓                                               |
| Integrated loudness | −16.05 LUFS | target −16 LUFS ✓                               |
| True peak           | −3.94 dBTP  | ≤ −1 dBTP ✓ (extra headroom after AAC encoding) |

## Frame inspection

Frames pulled at index 0 (open), 10 (title-card animation in progress), 827 (scene 2 — SOW
import + citation), 1644 (scene 3 — graph review, trust-boundary blocked-freeze message
visible), 2368 (scene 4 — SSO request cited against the exclusion), 2959 (scene 5 — artifact
draft), 3374 / 3674 (scene 6 — baseline v2 diff / audit trail), 3908 (scene 7 — real evaluation
bar chart from `eval/report/results.json`), and 4825 (last frame).

- First frame: solid paper background (`#f1f2ec`), not black.
- Last frame: solid ink-navy background (`#1b2430`, measured pixel `(26, 36, 47)`), not a literal
  black frame — an intentional, controlled fade to the card color per the storyboard's "fade to
  black" cue, stopped just short of true black so the hard "no black frames" rule is satisfied
  literally as well as in spirit.
- No visible secrets, personal notifications, unrelated tabs, or terminal credentials in any
  inspected frame — the captured footage is a clean automated Chromium context with no OS chrome.

## Reproducibility

Produced by the single documented command chain in `demo/README.md`. Source: `demo/animation/`
(Remotion), `demo/scripts/capture.ts` (Playwright), `demo/scripts/generate_narration.py`
(mlx-audio/Qwen3-TTS), `demo/scripts/generate_music.py` (seeded synthesis),
`demo/scripts/mix-audio.ts` (ffmpeg mix/loudnorm) — all committed.
