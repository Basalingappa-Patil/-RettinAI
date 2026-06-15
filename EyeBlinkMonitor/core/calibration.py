import time
# pyrefly: ignore [missing-import]
import numpy as np

CALIBRATION_DURATION = 5.0  # seconds to collect baseline EAR
MIN_SAMPLES = 30             # minimum valid samples required


class Calibrator:
    """
    Collects open-eye EAR samples for CALIBRATION_DURATION seconds,
    then derives a personalized blink threshold = baseline_ear * 0.75.
    """

    def __init__(self, duration=CALIBRATION_DURATION, on_complete=None):
        self.duration = duration
        self.on_complete = on_complete  # callback(threshold, baseline_ear)
        self._samples = []
        self._start_time = None
        self.running = False
        self.completed = False
        self.threshold = 0.25       # fallback if calibration fails
        self.baseline_ear = 0.30   # fallback

    def start(self):
        self._samples = []
        self._start_time = time.time()
        self.running = True
        self.completed = False

    def add_sample(self, ear):
        """Feed current EAR value during calibration phase."""
        if not self.running or self.completed:
            return
        elapsed = time.time() - self._start_time
        if elapsed >= self.duration:
            self._finalize()
            return
        # Only accept plausible open-eye EAR values
        if 0.15 < ear < 0.55:
            self._samples.append(ear)

    def _finalize(self):
        self.running = False
        self.completed = True
        if len(self._samples) >= MIN_SAMPLES:
            self.baseline_ear = float(np.mean(self._samples))
            self.threshold = round(self.baseline_ear * 0.75, 4)
        else:
            self.baseline_ear = 0.30
            self.threshold = 0.25
        if self.on_complete:
            self.on_complete(self.threshold, self.baseline_ear)

    @property
    def progress(self):
        """0.0 → 1.0 completion fraction."""
        if not self._start_time:
            return 0.0
        return min(1.0, (time.time() - self._start_time) / self.duration)

    @property
    def time_remaining(self):
        if not self._start_time:
            return self.duration
        return max(0.0, self.duration - (time.time() - self._start_time))
