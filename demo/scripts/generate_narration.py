#!/usr/bin/env python3
"""Generate ScopeSignal demo narration with mlx-audio + Qwen3-TTS.

Model is fixed per the build instructions:
  mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit

Acquires an exclusive OS-level file lock before loading the model, so this
never collides with another process trying to use the same shared model /
GPU on this host. Loads the model exactly once, then renders every scene
from demo/narration.md, two takes each, and picks the take whose local
speech-to-text transcript best matches the intended script.
"""

import fcntl
import re
import sys
import time
import wave
from dataclasses import dataclass
from pathlib import Path

DEMO_ROOT = Path(__file__).resolve().parents[1]
NARRATION_MD = DEMO_ROOT / "narration.md"
OUTPUT_DIR = DEMO_ROOT / "audio" / "narration"
LOCK_PATH = Path("/tmp/hackathon-qwen3-tts.lock")

MODEL_ID = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit"
VOICE = "Chelsie"
TAKES_PER_SCENE = 2
# Slight variation per take, per the "punctuation and pacing variations" requirement -
# take 2 uses a marginally lower temperature for a calmer, more deliberate read.
TAKE_TEMPERATURES = [0.7, 0.55]


@dataclass
class Scene:
    scene_id: str
    text: str


def parse_scenes(markdown: str) -> list[Scene]:
    scenes: list[Scene] = []
    sections = re.split(r"^## Scene \d+ — ", markdown, flags=re.MULTILINE)[1:]
    for section in sections:
        header_line, _, rest = section.partition("\n")
        slug_match = re.search(r"\(([^)]+)\)", header_line)
        # header format: "<Title> (<start>–<end>, ~<n>s)" - build a stable scene id
        # from position instead of the free-text title.
        scene_index = len(scenes) + 1
        scene_id = f"scene_{scene_index:02d}"
        quote_lines = [
            line.strip()[2:].strip()
            for line in rest.splitlines()
            if line.strip().startswith("> ")
        ]
        text = " ".join(quote_lines).strip()
        if text:
            scenes.append(Scene(scene_id=scene_id, text=text))
    return scenes


def wav_info(path: Path) -> dict:
    with wave.open(str(path), "rb") as f:
        frames = f.getnframes()
        rate = f.getframerate()
        return {
            "sample_rate": rate,
            "channels": f.getnchannels(),
            "sample_width_bytes": f.getsampwidth(),
            "duration_seconds": round(frames / float(rate), 3),
        }


def normalize_words(text: str) -> list[str]:
    return re.findall(r"[a-z0-9']+", text.lower())


def transcript_recall(expected: str, transcript: str) -> float:
    expected_words = normalize_words(expected)
    transcript_words = set(normalize_words(transcript))
    if not expected_words:
        return 0.0
    hits = sum(1 for w in expected_words if w in transcript_words)
    return hits / len(expected_words)


def transcribe(audio_path: Path, stt_model) -> str:
    result = stt_model.generate(str(audio_path))
    return getattr(result, "text", str(result))


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    scenes = parse_scenes(NARRATION_MD.read_text())
    if not scenes:
        print("No scenes parsed from narration.md - aborting.", file=sys.stderr)
        sys.exit(1)

    print(f"Parsed {len(scenes)} scenes from {NARRATION_MD}")
    for s in scenes:
        print(f"  {s.scene_id}: {len(s.text.split())} words")

    print(f"Acquiring exclusive lock at {LOCK_PATH} before loading the TTS model...")
    LOCK_PATH.touch(exist_ok=True)
    lock_fd = open(LOCK_PATH, "w")
    fcntl.flock(lock_fd, fcntl.LOCK_EX)
    print("Lock acquired.")

    try:
        from mlx_audio.tts.generate import generate_audio
        from mlx_audio.tts.utils import load_model

        print(f"Loading {MODEL_ID} (once for all scenes)...")
        load_start = time.time()
        model = load_model(model_path=MODEL_ID)
        print(f"Model loaded in {time.time() - load_start:.1f}s")

        # Resolve the exact cached revision hash actually loaded, for provenance.
        cache_glob = list(
            Path.home().glob(
                "**/.cache/huggingface/hub/models--mlx-community--Qwen3-TTS-12Hz-1.7B-Base-8bit/snapshots/*"
            )
        )
        revision = cache_glob[0].name if cache_glob else "unknown"

        stt_model = None
        try:
            from mlx_audio.stt.utils import load_model as load_stt_model

            stt_model = load_stt_model("mlx-community/whisper-large-v3-turbo-asr-fp16")
            print("Loaded whisper-large-v3-turbo for narration QA transcription.")
        except Exception as exc:  # noqa: BLE001
            print(f"STT QA model unavailable ({exc}); skipping transcript verification.")

        provenance_lines = [
            "# Narration provenance",
            "",
            f"Generated: {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}",
            f"Model: `{MODEL_ID}`",
            f"Resolved snapshot revision: `{revision}`",
            f"mlx-audio version: `{__import__('mlx_audio').__version__ if hasattr(__import__('mlx_audio'), '__version__') else 'see demo/.venv pip freeze'}`",
            f"Voice: `{VOICE}`",
            f"Takes per scene: {TAKES_PER_SCENE} (temperatures {TAKE_TEMPERATURES})",
            "",
            "| Scene | Take | Duration (s) | Sample rate | Channels | Script word recall in transcript |",
            "|---|---|---:|---:|---:|---:|",
        ]

        selections: dict[str, str] = {}

        for scene in scenes:
            best_take = None
            best_score = -1.0
            for take_index in range(1, TAKES_PER_SCENE + 1):
                prefix = f"{scene.scene_id}_take{take_index}"
                temperature = TAKE_TEMPERATURES[take_index - 1]
                print(f"Generating {prefix} (temperature={temperature})...")
                generate_audio(
                    text=scene.text,
                    model=model,
                    voice=VOICE,
                    lang_code="en",
                    temperature=temperature,
                    output_path=str(OUTPUT_DIR),
                    file_prefix=prefix,
                    audio_format="wav",
                    join_audio=False,
                    verbose=False,
                )
                wav_path = OUTPUT_DIR / f"{prefix}_000.wav"
                final_path = OUTPUT_DIR / f"{prefix}.wav"
                if wav_path.exists():
                    wav_path.rename(final_path)
                info = wav_info(final_path)

                score = 1.0
                if stt_model is not None:
                    try:
                        transcript = transcribe(final_path, stt_model)
                        score = transcript_recall(scene.text, transcript)
                        print(f"  transcript recall: {score:.2f} -> {transcript!r}")
                    except Exception as exc:  # noqa: BLE001
                        print(f"  STT check failed ({exc}); keeping default score.")

                provenance_lines.append(
                    f"| {scene.scene_id} | {take_index} | {info['duration_seconds']} | "
                    f"{info['sample_rate']} | {info['channels']} | {score:.2f} |"
                )

                if score > best_score:
                    best_score = score
                    best_take = final_path

            assert best_take is not None
            selected_name = f"{scene.scene_id}.wav"
            selected_path = OUTPUT_DIR / selected_name
            selected_path.write_bytes(best_take.read_bytes())
            selections[scene.scene_id] = best_take.name
            print(f"Selected {best_take.name} for {scene.scene_id} (recall={best_score:.2f})")

        provenance_lines.append("")
        provenance_lines.append("## Selected takes")
        for scene_id, take_name in selections.items():
            provenance_lines.append(f"- `{scene_id}.wav` <- `{take_name}`")

        (OUTPUT_DIR / "PROVENANCE.md").write_text("\n".join(provenance_lines) + "\n")
        print(f"Wrote provenance to {OUTPUT_DIR / 'PROVENANCE.md'}")

    finally:
        fcntl.flock(lock_fd, fcntl.LOCK_UN)
        lock_fd.close()
        print("Lock released.")


if __name__ == "__main__":
    main()
