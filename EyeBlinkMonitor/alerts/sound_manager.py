"""
sound_manager.py
Plays alert sounds using pygame. Falls back silently if audio unavailable.
Generates a sine-wave WAV file if sounds/alert.wav is missing.
"""

import os
import threading
import numpy as np
from pathlib import Path
from utils.file_utils import get_path

SOUNDS_DIR = get_path("sounds")
ALERT_WAV  = SOUNDS_DIR / "alert.wav"


def _generate_alert_wav(path: Path):
    """Generate a gentle two-tone chime WAV without external dependencies."""
    import wave, struct
    SOUNDS_DIR.mkdir(exist_ok=True)
    sample_rate = 44100
    duration    = 0.4   # seconds per tone
    tones       = [880, 1100]  # Hz

    samples = []
    for freq in tones:
        t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
        # Sine wave with fade-in/out envelope
        envelope = np.hanning(len(t))
        wave_data = (envelope * np.sin(2 * np.pi * freq * t) * 22000).astype(np.int16)
        samples.extend(wave_data.tolist())
        # Small silence gap between tones
        samples.extend([0] * int(sample_rate * 0.05))

    with wave.open(str(path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack(f"<{len(samples)}h", *samples))


class SoundManager:
    """Thread-safe non-blocking sound player."""

    def __init__(self):
        self._ready = False
        self._lock  = threading.Lock()
        self._init_pygame()

    def _init_pygame(self):
        try:
            import pygame
            pygame.mixer.init(frequency=44100, size=-16, channels=1, buffer=512)
            if not ALERT_WAV.exists():
                _generate_alert_wav(ALERT_WAV)
            self._sound = pygame.mixer.Sound(str(ALERT_WAV))
            self._sound.set_volume(0.7)
            self._ready = True
        except Exception as e:
            print(f"[SoundManager] Audio unavailable: {e}")
            self._ready = False

    def play(self):
        """Play alert sound in a daemon thread (non-blocking)."""
        if not self._ready:
            return
        t = threading.Thread(target=self._play_safe, daemon=True)
        t.start()

    def _play_safe(self):
        with self._lock:
            try:
                self._sound.play()
                import pygame
                pygame.time.wait(int(self._sound.get_length() * 1000) + 100)
            except Exception:
                pass

    def shutdown(self):
        try:
            import pygame
            pygame.mixer.quit()
        except Exception:
            pass
