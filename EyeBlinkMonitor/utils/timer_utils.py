import time
import threading


class RepeatingTimer:
    """Calls a function repeatedly at a fixed interval (non-blocking)."""
    def __init__(self, interval, func, *args, **kwargs):
        self.interval = interval
        self.func = func
        self.args = args
        self.kwargs = kwargs
        self._timer = None
        self.running = False

    def _run(self):
        self.func(*self.args, **self.kwargs)
        if self.running:
            self._timer = threading.Timer(self.interval, self._run)
            self._timer.daemon = True
            self._timer.start()

    def start(self):
        if not self.running:
            self.running = True
            self._timer = threading.Timer(self.interval, self._run)
            self._timer.daemon = True
            self._timer.start()

    def stop(self):
        self.running = False
        if self._timer:
            self._timer.cancel()


class Stopwatch:
    """Simple elapsed-time stopwatch."""
    def __init__(self):
        self._start = None
        self._elapsed = 0.0
        self._running = False

    def start(self):
        if not self._running:
            self._start = time.time()
            self._running = True

    def pause(self):
        if self._running:
            self._elapsed += time.time() - self._start
            self._running = False

    def reset(self):
        self._elapsed = 0.0
        self._start = time.time() if self._running else None

    @property
    def elapsed(self):
        if self._running:
            return self._elapsed + (time.time() - self._start)
        return self._elapsed

    def format(self):
        e = int(self.elapsed)
        h, rem = divmod(e, 3600)
        m, s = divmod(rem, 60)
        return f"{h:02d}:{m:02d}:{s:02d}"
