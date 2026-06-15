from enum import Enum
import threading


class AppState(Enum):
    IDLE = "idle"
    CALIBRATING = "calibrating"
    ACTIVE = "active"
    NO_FACE = "no_face"
    LOW_LIGHT = "low_light"
    PAUSED = "paused"
    STOPPED = "stopped"


STATE_MESSAGES = {
    AppState.IDLE:        "Ready — press Start to begin",
    AppState.CALIBRATING: "Calibrating... Look normally at the screen",
    AppState.ACTIVE:      "Monitoring active",
    AppState.NO_FACE:     "No face detected — sit in front of camera",
    AppState.LOW_LIGHT:   "Poor lighting — improve room brightness",
    AppState.PAUSED:      "Monitoring paused",
    AppState.STOPPED:     "Session stopped",
}

STATE_COLORS = {
    AppState.IDLE:        "#888888",
    AppState.CALIBRATING: "#00aaff",
    AppState.ACTIVE:      "#00ff88",
    AppState.NO_FACE:     "#ffaa00",
    AppState.LOW_LIGHT:   "#ffaa00",
    AppState.PAUSED:      "#aaaaaa",
    AppState.STOPPED:     "#ff4444",
}


class StateManager:
    def __init__(self):
        self._state = AppState.IDLE
        self._lock = threading.RLock()
        self._callbacks = []

    @property
    def state(self):
        with self._lock:
            return self._state

    @state.setter
    def state(self, new_state):
        with self._lock:
            if self._state == new_state:
                return
            self._state = new_state
        # Fire callbacks outside lock to avoid deadlocks
        for cb in self._callbacks:
            try:
                cb(new_state)
            except Exception:
                pass

    def add_callback(self, cb):
        self._callbacks.append(cb)

    @property
    def message(self):
        return STATE_MESSAGES.get(self.state, "")

    @property
    def color(self):
        return STATE_COLORS.get(self.state, "#888888")

    def is_monitoring(self):
        return self.state in (AppState.ACTIVE, AppState.NO_FACE, AppState.LOW_LIGHT)
