import threading
import queue


class ThreadSafeDict:
    """Thread-safe dictionary for sharing data between threads."""
    def __init__(self, initial=None):
        self._data = dict(initial or {})
        self._lock = threading.RLock()

    def get(self, key, default=None):
        with self._lock:
            return self._data.get(key, default)

    def set(self, key, value):
        with self._lock:
            self._data[key] = value

    def update(self, d):
        with self._lock:
            self._data.update(d)

    def snapshot(self):
        with self._lock:
            return dict(self._data)


class WorkerThread(threading.Thread):
    """Base daemon worker thread with stop support."""
    def __init__(self, name="WorkerThread"):
        super().__init__(name=name, daemon=True)
        self._stop_event = threading.Event()

    def stop(self):
        self._stop_event.set()

    @property
    def stopped(self):
        return self._stop_event.is_set()

    def run(self):
        raise NotImplementedError
