import numpy as np

# MediaPipe Face Mesh landmark indices for EAR calculation
# Order: [p1(outer), p2(top-outer), p3(top-inner), p4(inner), p5(bot-inner), p6(bot-outer)]
LEFT_EYE_INDICES  = [33, 160, 158, 133, 153, 144]
RIGHT_EYE_INDICES = [362, 385, 387, 263, 373, 380]


def euclidean(p1, p2):
    return np.sqrt((p1[0] - p2[0]) ** 2 + (p1[1] - p2[1]) ** 2)


def calculate_ear(landmarks):
    """
    Eye Aspect Ratio:
        EAR = (|p2-p6| + |p3-p5|) / (2 * |p1-p4|)
    landmarks: list of 6 (x, y) tuples
    """
    A = euclidean(landmarks[1], landmarks[5])
    B = euclidean(landmarks[2], landmarks[4])
    C = euclidean(landmarks[0], landmarks[3])
    if C < 1e-6:
        return 0.30  # safe fallback for degenerate case
    return (A + B) / (2.0 * C)


def get_eye_landmarks(face_landmarks, indices, w, h):
    """Extract pixel coordinates for given landmark indices."""
    return [
        (int(face_landmarks.landmark[i].x * w),
         int(face_landmarks.landmark[i].y * h))
        for i in indices
    ]


def calculate_brightness(frame):
    """Return mean brightness (0–255) of the frame."""
    import cv2
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    return float(np.mean(gray))
