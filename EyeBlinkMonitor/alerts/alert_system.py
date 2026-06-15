"""
alert_system.py
Escalating alert system:
  Level 1 (rate 10-12): subtle status indicator (handled by GUI colour change)
  Level 2 (rate  7-10): popup reminder window
  Level 3 (rate   < 7): popup + sound alert
Includes cooldown timer so alerts are not spammy.
"""

import time
import threading
import tkinter as tk
from tkinter import font as tkfont


# Alert levels
LEVEL_NONE   = 0
LEVEL_SUBTLE = 1   # colour only (GUI handles)
LEVEL_POPUP  = 2   # popup window
LEVEL_SOUND  = 3   # popup + sound


def get_alert_level(blink_rate: int) -> int:
    if blink_rate >= 12:
        return LEVEL_NONE
    elif blink_rate >= 10:
        return LEVEL_SUBTLE
    elif blink_rate >= 7:
        return LEVEL_POPUP
    else:
        return LEVEL_SOUND


class AlertSystem:
    """
    Evaluates blink rate each second and fires alerts as needed.
    All popup creation must run on the Tkinter main thread;
    callers should pass a root.after-compatible scheduler.
    """

    def __init__(self, sound_manager, settings: dict, schedule_fn=None):
        """
        sound_manager : SoundManager instance
        settings      : live settings dict
        schedule_fn   : callable(ms, func) — typically root.after
        """
        self.sound     = sound_manager
        self.settings  = settings
        self.schedule  = schedule_fn   # set after GUI is ready

        self._last_alert_time = 0.0
        self._popup_open      = False
        self._lock            = threading.Lock()
        self._popup_window    = None
        self.last_level       = LEVEL_NONE

    # ── Public API ────────────────────────────────────────────────────────────

    def evaluate(self, blink_rate: int) -> int:
        """
        Called every second from background thread.
        Returns the alert level fired (0 = nothing).
        """
        level    = get_alert_level(blink_rate)
        cooldown = self.settings.get("alert_cooldown", 30)

        self.last_level = level

        if level <= LEVEL_SUBTLE:
            return level   # GUI handles colour; nothing extra to do

        now = time.time()
        with self._lock:
            if now - self._last_alert_time < cooldown:
                return LEVEL_NONE   # still in cooldown
            if self._popup_open:
                return LEVEL_NONE   # popup already visible
            self._last_alert_time = now

        # Play sound for severe level
        if level >= LEVEL_SOUND:
            self.sound.play()

        # Schedule popup on main thread
        if self.schedule:
            self.schedule(0, lambda: self._show_popup(blink_rate, level))

        return level

    def close_popup(self):
        with self._lock:
            if self._popup_window:
                try:
                    self._popup_window.destroy()
                except Exception:
                    pass
                self._popup_window = None
            self._popup_open = False

    # ── Popup UI ──────────────────────────────────────────────────────────────

    def _show_popup(self, blink_rate, level):
        with self._lock:
            if self._popup_open:
                return
            self._popup_open = True

        win = tk.Toplevel()
        win.title("👁  Blink Reminder")
        win.resizable(False, False)
        win.attributes("-topmost", True)
        win.configure(bg="#0f0f1a")

        # Centre on screen
        w, h = 380, 220
        sw = win.winfo_screenwidth()
        sh = win.winfo_screenheight()
        win.geometry(f"{w}x{h}+{(sw-w)//2}+{(sh-h)//2}")

        colour = "#ff4444" if level >= LEVEL_SOUND else "#ffaa00"

        tk.Label(win, text="👁", font=("Segoe UI", 42),
                 bg="#0f0f1a", fg=colour).pack(pady=(20, 4))

        tk.Label(win, text="Please Blink!",
                 font=("Segoe UI", 18, "bold"),
                 bg="#0f0f1a", fg="#ffffff").pack()

        msg = (f"Your blink rate is only {blink_rate} blinks/min.\n"
               "Normal is 15–20. Take a moment to blink slowly.")
        tk.Label(win, text=msg,
                 font=("Segoe UI", 10),
                 bg="#0f0f1a", fg="#aaaaaa",
                 wraplength=340, justify="center").pack(pady=8)

        def _close():
            with self._lock:
                self._popup_window = None
                self._popup_open   = False
            win.destroy()

        tk.Button(win, text="  Got it  ",
                  font=("Segoe UI", 11, "bold"),
                  bg=colour, fg="#ffffff",
                  relief="flat", cursor="hand2",
                  command=_close).pack(pady=4)

        # Auto-close after 8 seconds
        win.after(8000, _close)

        with self._lock:
            self._popup_window = win

        # Flash window border to draw attention
        self._flash_window(win, colour, 3)
        win.protocol("WM_DELETE_WINDOW", _close)

    def _flash_window(self, win, colour, times):
        """Briefly flash window background to draw attention."""
        def _do_flash(n, toggle):
            if n <= 0 or not win.winfo_exists():
                return
            bg = colour if toggle else "#0f0f1a"
            try:
                win.configure(bg=bg)
            except Exception:
                return
            win.after(250, lambda: _do_flash(n - 1, not toggle))
        _do_flash(times * 2, True)
