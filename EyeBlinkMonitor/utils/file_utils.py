import os
import json
from pathlib import Path

BASE_DIR = Path(__file__).parent.parent

DIRS_TO_CREATE = [
    BASE_DIR / "data",
    BASE_DIR / "sounds",
    BASE_DIR / "assets",
]

def ensure_directories():
    for d in DIRS_TO_CREATE:
        d.mkdir(exist_ok=True)

def get_path(*parts):
    return BASE_DIR.joinpath(*parts)

def load_json(path, default=None):
    try:
        with open(path, 'r') as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default if default is not None else {}

def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
