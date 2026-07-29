# ScopeSignal demo package

Final deliverable: [`final/fuzzy-vortex-3acd-demo.mp4`](final/fuzzy-vortex-3acd-demo.mp4)
(1920x1080, 30fps, H.264/yuv420p, AAC stereo, ~2:41, see `final/METADATA.md`).
The unlisted release is <https://youtu.be/pVIz7aoOCSo>. YouTube Studio
readback confirmed the custom product-frame thumbnail, authored timed English
captions, HD processing, clear checks, and unlisted visibility.

Storyboard: [`demo.yaml`](demo.yaml). Narration script: [`narration.md`](narration.md).

## What's real here

- **Product footage** (`capture/page@*.webm`): an actual Playwright recording of the real running
  product — real login, real SOW import and extraction, real graph review and approval, real
  baseline freeze, real SSO change-request classification with a real cited exclusion, real
  artifact approval, real baseline v2 diff, real audit trail. Not a mockup, not a screen mock.
- **Narration** (`audio/narration/scene_0*.wav`): generated locally with
  `mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit` via `mlx-audio`, two takes per scene, each
  transcribed locally (Whisper large-v3-turbo) and scored against the intended script; the
  higher-recall take was kept per scene. Full provenance (model revision hash, mlx-audio version,
  per-take duration/sample-rate/recall) in `audio/narration/PROVENANCE.md`.
- **Music** (`audio/music/track.wav`): a seeded, fully-synthesized original track (sine-wave mallet
  motif + soft sub-bass pulse, no samples, no vocals) — see `scripts/generate_music.py` and
  `audio/music/PROVENANCE.json` for the seed and arrangement.
- **Evaluation chart** (scene 7 of the final video): driven directly from `eval/report/results.json`
  — the same real, frozen 50-case evaluation numbers documented in that file, not hand-typed.
- **Captions**: derived from the same scene timing data and the exact narration script text that
  was fed to the TTS model, so they stay aligned to the real audio.

## Reproducing the final video from scratch

```bash
# 0. Product + DB must be reachable at the ports below (see docs/SETUP.md)
docker compose up -d db
pnpm --filter @scopesignal/api run db:migrate
pnpm --filter @scopesignal/api run start &         # http://127.0.0.1:15401
pnpm --filter @scopesignal/web run dev:e2e &        # http://127.0.0.1:15420

# 1. Record real product footage (resets the DB first for a deterministic run)
pnpm exec tsx demo/scripts/capture.ts

# 2. Generate narration (requires the demo Python env; see below). Only needs
#    to be re-run if demo/narration.md changes.
source demo/.venv/bin/activate
python3 demo/scripts/generate_narration.py

# 3. Generate the original music bed (deterministic, seeded)
python3 demo/scripts/generate_music.py

# 4. Build the scene timeline from the real capture + narration durations
pnpm exec tsx demo/scripts/build-timeline.ts

# 5. Mix narration + ducked music to -16 LUFS / -1 dBTP
pnpm exec tsx demo/scripts/mix-audio.ts

# 6. Render captions, screenshots, thumbnail, and the architecture diagram
python3 demo/scripts/generate_captions.py
python3 demo/scripts/generate_architecture_diagram.py
# (screenshots/thumbnail are frame-grabbed from the final render - step 8)

# 7. Render the final video with Remotion
cd demo/animation && pnpm install && pnpm exec remotion render src/index.ts DemoComposition ../final/fuzzy-vortex-3acd-demo.mp4

# 8. Force strict yuv420p/limited-range + faststart (Chrome headless renders
#    full-range by default) and validate
ffmpeg -y -i demo/final/fuzzy-vortex-3acd-demo.mp4 -vf format=yuv420p \
  -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -c:a copy \
  -movflags +faststart demo/final/fuzzy-vortex-3acd-demo.fixed.mp4
mv demo/final/fuzzy-vortex-3acd-demo.fixed.mp4 demo/final/fuzzy-vortex-3acd-demo.mp4
```

Steps 1–6 were already run for the committed artifacts in this repo; re-running the full chain
end to end reproduces them (narration/music are deterministic given the same model/seed; the
Playwright capture is deterministic given the same fixture text and `DEMO_SEED`).

## Directory guide

| Path               | Contents                                                                    |
| ------------------ | --------------------------------------------------------------------------- |
| `capture/`         | Real Playwright screen recording + `scene-marks.json` timing marks          |
| `animation/`       | Remotion project (source of truth for the composited video)                 |
| `audio/narration/` | Real Qwen3-TTS output, both takes per scene, + provenance                   |
| `audio/music/`     | Original synthesized music bed + generation script/provenance               |
| `audio/mix/`       | Narration-only stem, music-only stem, ducked music stem, final mix          |
| `captions/`        | `.srt` / `.vtt`, sentence-level, timed to real scene/narration data         |
| `screenshots/`     | 7 real frame-grabs from the final render + 1 generated architecture diagram |
| `thumbnail/`       | 16:9 thumbnail + hero image (both real product frames)                      |
| `final/`           | The final MP4 + its metadata report                                         |

## Honest limitations of this package

- Fixture-mode extraction/classification throughout (no `ANTHROPIC_API_KEY` in this environment) —
  labeled on screen via the "fixture mode" pill and stated explicitly in the closing scene.
- No practitioner usability footage — none has been conducted (see `docs/PRACTITIONER_EVAL.md`).
- Captions are sentence-level with duration split proportionally by character count within each
  scene's real narration duration, not word-level forced alignment.
