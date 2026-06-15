"""
blink_detector.py
Real-time blink detection engine using MediaPipe Face Mesh.
Runs in a background thread; results communicated via ThreadSafeDict.
"""

import os
import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np
import time
from collections import deque

from core.ear_calculator import (
    LEFT_EYE_INDICES, RIGHT_EYE_INDICES,
    calculate_ear, get_eye_landmarks, calculate_brightness
)
from core.state_manager import AppState

# ── FaceLms Compatibility Mock ───────────────────────────────────────────────
class FaceLmsMock:
    def __init__(self, landmarks_list):
        self.landmark = landmarks_list

LOW_LIGHT_THRESHOLD = 55.0   # mean pixel brightness below this → low light
NO_FACE_TIMEOUT     = 2.0    # seconds without face → NO_FACE state

# Colours for overlay drawing
CLR_LANDMARK = (0, 255, 200)
CLR_BOX      = (0, 200, 255)
CLR_EAR_OK   = (0, 255, 100)
CLR_EAR_LOW  = (0, 80, 255)
FONT         = cv2.FONT_HERSHEY_SIMPLEX


class BlinkDetector:
    """
    Processes webcam frames, detects blinks using EAR algorithm.

    Usage (background thread):
        detector = BlinkDetector(settings_dict)
        frame, result = detector.process_frame(bgr_frame)
    """

    def __init__(self, settings: dict):
        self.settings = settings          # live reference; values may change
        
        current_dir = os.path.dirname(os.path.abspath(__file__))
        project_dir = os.path.dirname(current_dir)
        model_path = os.path.join(project_dir, 'face_landmarker.task')

        base_options = python.BaseOptions(model_asset_path=model_path)
        options = vision.FaceLandmarkerOptions(
            base_options=base_options,
            output_face_blendshapes=False,
            output_facial_transformation_matrixes=False,
            num_faces=1
        )
        self.face_mesh = vision.FaceLandmarker.create_from_options(options)

        # ── Blink state ──────────────────────────────────────────────────────
        self.blink_count   = 0
        self.frame_counter = 0            # consecutive frames below threshold
        self.blink_active  = False        # debounce flag
        self.ear           = 0.30

        # Timestamps of recent blinks (last 60 s) for rate calculation
        self._blink_ts: deque = deque()
        self.last_blink_time = time.time()

        # ── Face / light state ───────────────────────────────────────────────
        self.face_detected  = False
        self.brightness     = 255.0
        self._last_face_time = time.time()

    # ── Public API ────────────────────────────────────────────────────────────

    def process_frame(self, frame):
        """
        Detect face, eyes and blinks in one BGR frame.
        Returns (annotated_frame, result_dict).
        """
        h, w = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        # Convert BGR frame to MediaPipe Image
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        results = self.face_mesh.detect(mp_image)

        self.brightness = calculate_brightness(frame)
        blink_occurred  = False

        if results.face_landmarks:
            self._last_face_time = time.time()
            self.face_detected   = True
            face_lms             = FaceLmsMock(results.face_landmarks[0])

            left_eye  = get_eye_landmarks(face_lms, LEFT_EYE_INDICES,  w, h)
            right_eye = get_eye_landmarks(face_lms, RIGHT_EYE_INDICES, w, h)

            left_ear  = calculate_ear(left_eye)
            right_ear = calculate_ear(right_eye)
            self.ear  = (left_ear + right_ear) / 2.0

            blink_occurred = self._update_blink_state()

            self._draw_overlay(frame, left_eye, right_eye)

        else:
            self.face_detected = False
            self.ear = 0.0
            self.last_blink_time = time.time()

        # Purge blink timestamps older than 60 s
        cutoff = time.time() - 60.0
        while self._blink_ts and self._blink_ts[0] < cutoff:
            self._blink_ts.popleft()

        state = self._determine_state()
        self._draw_status_bar(frame, state)

        return frame, {
            "ear":            round(self.ear, 4),
            "blink_count":    self.blink_count,
            "blink_rate":     self.get_blink_rate(),
            "blink_occurred": blink_occurred,
            "face_detected":  self.face_detected,
            "brightness":     round(self.brightness, 1),
            "state":          state,
            "time_since_last_blink": round(time.time() - self.last_blink_time, 1)
        }

    def process_frame_calibration(self, frame, calibrator):
        """Lightweight processing during calibration — feed EAR to calibrator."""
        h, w = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        # Convert BGR frame to MediaPipe Image
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        results = self.face_mesh.detect(mp_image)

        if results.face_landmarks:
            face_lms  = FaceLmsMock(results.face_landmarks[0])
            left_eye  = get_eye_landmarks(face_lms, LEFT_EYE_INDICES,  w, h)
            right_eye = get_eye_landmarks(face_lms, RIGHT_EYE_INDICES, w, h)
            ear = (calculate_ear(left_eye) + calculate_ear(right_eye)) / 2.0
            self.ear = ear
            calibrator.add_sample(ear)
            self._draw_overlay(frame, left_eye, right_eye)

        # Progress bar overlay
        prog = calibrator.progress
        bar_w = int(w * prog)
        cv2.rectangle(frame, (0, h - 8), (bar_w, h), (0, 200, 255), -1)
        label = f"Calibrating... {calibrator.time_remaining:.1f}s"
        cv2.putText(frame, label, (10, h - 14), FONT, 0.5, (255, 255, 255), 1)
        return frame

    def get_blink_rate(self):
        """Blinks per minute based on last 60 seconds."""
        cutoff = time.time() - 60.0
        recent = [t for t in self._blink_ts if t >= cutoff]
        return len(recent)

    def add_blink_for_calibration(self, calibrator):
        if self.face_detected:
            calibrator.add_sample(self.ear)

    def reset_session(self):
        self.blink_count   = 0
        self.frame_counter = 0
        self.blink_active  = False
        self._blink_ts.clear()

    def release(self):
        self.face_mesh.close()

    # ── Private helpers ───────────────────────────────────────────────────────

    def _update_blink_state(self):
        """Debounced blink detection. Returns True if a new blink is counted."""
        threshold = self.settings.get("ear_threshold", 0.25)
        consec    = self.settings.get("consec_frames", 3)
        blink_occurred = False

        if self.ear < threshold and not self.blink_active:
            self.frame_counter += 1
            if self.frame_counter >= consec:
                self.blink_active  = True
                self.blink_count  += 1
                blink_occurred     = True
                self._blink_ts.append(time.time())
                self.last_blink_time = time.time()
        elif self.ear >= threshold:
            self.blink_active  = False
            self.frame_counter = 0

        return blink_occurred

    def _determine_state(self):
        if self.brightness < LOW_LIGHT_THRESHOLD:
            return AppState.LOW_LIGHT
        if not self.face_detected and (time.time() - self._last_face_time) > NO_FACE_TIMEOUT:
            return AppState.NO_FACE
        return AppState.ACTIVE

    def _draw_overlay(self, frame, left_eye, right_eye):
        threshold = self.settings.get("ear_threshold", 0.25)
        colour = CLR_EAR_OK if self.ear >= threshold else CLR_EAR_LOW

        for eye in (left_eye, right_eye):
            for pt in eye:
                cv2.circle(frame, pt, 2, CLR_LANDMARK, -1)
            xs = [p[0] for p in eye]; ys = [p[1] for p in eye]
            cv2.rectangle(frame,
                          (min(xs) - 4, min(ys) - 4),
                          (max(xs) + 4, max(ys) + 4),
                          CLR_BOX, 1)

        cv2.putText(frame, f"EAR: {self.ear:.3f}", (8, 22),
                    FONT, 0.55, colour, 1, cv2.LINE_AA)

    def _draw_status_bar(self, frame, state):
        h, w = frame.shape[:2]
        rate = self.get_blink_rate()
        label = f"Blinks/min: {rate}  |  Brightness: {self.brightness:.0f}"
        cv2.putText(frame, label, (8, h - 10),
                    FONT, 0.45, (200, 200, 200), 1, cv2.LINE_AA)
