#!/usr/bin/env python3
"""Deterministic, seeded original music bed for the ScopeSignal demo.

No samples, no copyrighted material: every sound is synthesized from sine
waves with hand-written ADSR envelopes. Committed here (not just its output)
so the track is reproducible from `python3 demo/scripts/generate_music.py`.

Style: sparse mallet motif over a soft sub-bass pulse, ~84 BPM, no vocals,
no trailer percussion. Seeded random walk through a pentatonic scale for the
mallet line so the piece has motion without being metronomic or looped.
"""

import json
import math
import wave
from pathlib import Path

import numpy as np

SEED = 20260722
SAMPLE_RATE = 44100
BPM = 84
BEAT_SECONDS = 60.0 / BPM
DURATION_SECONDS = 161.0  # >= final video length; trimmed to exact length at mix time.

ROOT_HZ = 65.41  # C2, soft sub-bass root
PENTATONIC_RATIOS = [1.0, 9 / 8, 5 / 4, 3 / 2, 5 / 3]  # major pentatonic scale degrees
MALLET_OCTAVE_MULT = 4  # mallet plays ~2 octaves above the bass root


def adsr(n_samples: int, sr: int, attack: float, decay: float, sustain: float, release: float) -> np.ndarray:
    attack_n = max(1, int(attack * sr))
    decay_n = max(1, int(decay * sr))
    release_n = max(1, int(release * sr))
    sustain_n = max(0, n_samples - attack_n - decay_n - release_n)

    env = np.concatenate(
        [
            np.linspace(0, 1, attack_n, endpoint=False),
            np.linspace(1, sustain, decay_n, endpoint=False),
            np.full(sustain_n, sustain),
            np.linspace(sustain, 0, release_n, endpoint=True),
        ]
    )
    if len(env) < n_samples:
        env = np.pad(env, (0, n_samples - len(env)))
    return env[:n_samples]


def tone(freq: float, n_samples: int, sr: int, harmonics: list[tuple[float, float]]) -> np.ndarray:
    t = np.arange(n_samples) / sr
    signal = np.zeros(n_samples)
    for ratio, amp in harmonics:
        signal += amp * np.sin(2 * math.pi * freq * ratio * t)
    return signal


def render_bass_pulse(total_samples: int, rng: np.random.Generator) -> np.ndarray:
    out = np.zeros(total_samples)
    beat_samples = BEAT_SECONDS * SAMPLE_RATE
    n_beats = int(total_samples / beat_samples)
    for beat in range(n_beats):
        # Soft pulse on beats 1 and 3 of every bar (4/4), skipped occasionally for space.
        if beat % 2 != 0:
            continue
        if rng.random() < 0.12:
            continue
        start = int(beat * beat_samples)
        note_duration = BEAT_SECONDS * 1.8
        n = int(note_duration * SAMPLE_RATE)
        if start + n > total_samples:
            n = total_samples - start
        if n <= 0:
            continue
        env = adsr(n, SAMPLE_RATE, attack=0.08, decay=0.25, sustain=0.35, release=note_duration * 0.5)
        wave_ = tone(ROOT_HZ, n, SAMPLE_RATE, harmonics=[(1.0, 1.0), (2.0, 0.15)])
        out[start : start + n] += 0.18 * env * wave_
    return out


def render_mallet(total_samples: int, rng: np.random.Generator) -> np.ndarray:
    out = np.zeros(total_samples)
    step_beats = 2.0  # a mallet note roughly every 2 beats, sometimes skipped/doubled
    step_samples = step_beats * BEAT_SECONDS * SAMPLE_RATE
    n_steps = int(total_samples / step_samples)

    degree = 2  # start mid-scale
    for step in range(n_steps):
        roll = rng.random()
        if roll < 0.28:
            continue  # rest - keeps it sparse, not metronomic
        move = rng.choice([-2, -1, -1, 0, 1, 1, 2])
        degree = int(np.clip(degree + move, 0, len(PENTATONIC_RATIOS) - 1))
        freq = ROOT_HZ * MALLET_OCTAVE_MULT * PENTATONIC_RATIOS[degree]

        start = int(step * step_samples)
        note_duration = step_beats * BEAT_SECONDS * rng.uniform(0.6, 0.95)
        n = int(note_duration * SAMPLE_RATE)
        if start + n > total_samples:
            n = total_samples - start
        if n <= 0:
            continue

        env = adsr(n, SAMPLE_RATE, attack=0.004, decay=0.35, sustain=0.0, release=note_duration * 0.6)
        wave_ = tone(
            freq,
            n,
            SAMPLE_RATE,
            harmonics=[(1.0, 1.0), (2.0, 0.25), (3.01, 0.08)],  # slightly detuned partial = bell-like shimmer
        )
        amp = rng.uniform(0.05, 0.09)
        out[start : start + n] += amp * env * wave_
    return out


def apply_fades(mono: np.ndarray, sr: int, fade_in_s: float, fade_out_s: float) -> np.ndarray:
    n = len(mono)
    fade_in_n = int(fade_in_s * sr)
    fade_out_n = int(fade_out_s * sr)
    mono = mono.copy()
    mono[:fade_in_n] *= np.linspace(0, 1, fade_in_n)
    mono[-fade_out_n:] *= np.linspace(1, 0, fade_out_n)
    return mono


def to_stereo_with_width(mono: np.ndarray, width_ms: float, sr: int) -> np.ndarray:
    delay_samples = int(width_ms / 1000 * sr)
    right = np.pad(mono, (delay_samples, 0))[: len(mono)]
    left = mono
    stereo = np.stack([left, right], axis=1)
    return stereo


def main() -> None:
    rng = np.random.default_rng(SEED)
    total_samples = int(DURATION_SECONDS * SAMPLE_RATE)

    bass = render_bass_pulse(total_samples, np.random.default_rng(SEED + 1))
    mallet = render_mallet(total_samples, np.random.default_rng(SEED + 2))

    mix = bass + mallet
    mix = apply_fades(mix, SAMPLE_RATE, fade_in_s=2.0, fade_out_s=3.0)

    peak = np.max(np.abs(mix))
    if peak > 0:
        mix = mix / peak * 0.65  # headroom before final loudness normalization at mix time

    stereo = to_stereo_with_width(mix, width_ms=11, sr=SAMPLE_RATE)
    pcm = np.clip(stereo, -1.0, 1.0)
    pcm_int16 = (pcm * 32767).astype(np.int16)

    out_dir = Path(__file__).resolve().parents[1] / "audio" / "music"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "track.wav"

    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm_int16.tobytes())

    provenance = {
        "seed": SEED,
        "sampleRate": SAMPLE_RATE,
        "bpm": BPM,
        "durationSeconds": DURATION_SECONDS,
        "rootHz": ROOT_HZ,
        "scale": "major pentatonic (seeded random walk for mallet line)",
        "layers": ["soft sub-bass pulse (sine + faint 2nd harmonic)", "sparse mallet motif (sine + 2nd/slightly-detuned-3rd harmonic)"],
        "vocals": False,
        "generatedBy": "demo/scripts/generate_music.py",
    }
    (out_dir / "PROVENANCE.json").write_text(json.dumps(provenance, indent=2))
    print(f"Wrote {out_path} ({DURATION_SECONDS:.1f}s, seed={SEED})")


if __name__ == "__main__":
    main()
