import time


class FPSController:
    """Limits processing loop to a target FPS to reduce CPU usage."""

    def __init__(self, target_fps=25):
        self.target_fps = target_fps
        self.frame_time = 1.0 / target_fps
        self._last_time = time.perf_counter()
        self._fps_history = []
        self._last_fps_calc = time.perf_counter()
        self._frame_count = 0

    def tick(self):
        """Call at the end of each frame. Sleeps to maintain target FPS."""
        now = time.perf_counter()
        elapsed = now - self._last_time
        sleep_time = self.frame_time - elapsed
        if sleep_time > 0:
            time.sleep(sleep_time)
        self._last_time = time.perf_counter()

        # Track actual FPS
        self._frame_count += 1
        if self._last_time - self._last_fps_calc >= 1.0:
            self._fps_history.append(self._frame_count)
            if len(self._fps_history) > 5:
                self._fps_history.pop(0)
            self._frame_count = 0
            self._last_fps_calc = self._last_time

    @property
    def current_fps(self):
        if self._fps_history:
            return round(sum(self._fps_history) / len(self._fps_history), 1)
        return 0.0
