import os
import sys

def create_desktop_shortcut():
    # 1. Determine user profile and desktop path
    user_profile = os.environ.get('USERPROFILE')
    if not user_profile:
        print("Error: USERPROFILE environment variable not found.")
        return

    # Check common Windows Desktop paths (including OneDrive configurations)
    desktop_paths = [
        os.path.join(user_profile, 'Desktop'),
        os.path.join(user_profile, 'OneDrive', 'Desktop'),
        os.path.join(user_profile, 'OneDrive - Personal', 'Desktop')
    ]

    desktop_dir = None
    for path in desktop_paths:
        if os.path.exists(path):
            desktop_dir = path
            break

    if not desktop_dir:
        # Fallback to the first path if none exist, just in case
        desktop_dir = os.path.join(user_profile, 'Desktop')
        try:
            os.makedirs(desktop_dir, exist_ok=True)
        except Exception:
            pass

    print(f"Target Desktop Directory: {desktop_dir}")

    # 2. Paths for the launcher
    project_dir = "D:\\eye\\EyeBlinkMonitor"
    pythonw_path = os.path.join(project_dir, "venv", "Scripts", "pythonw.exe")
    main_py_path = os.path.join(project_dir, "main.py")

    # 3. Create the windowless .bat launcher content
    bat_content = f"""@echo off
:: Launches Eye Blink Monitor seamlessly in the background without opening a black command console.
cd /d "{project_dir}"
start "" "{pythonw_path}" "{main_py_path}"
"""

    bat_filename = "EyeBlinkMonitor.bat"
    desktop_file_path = os.path.join(desktop_dir, bat_filename)

    try:
        # Write .bat file to the Desktop
        with open(desktop_file_path, "w", encoding="utf-8") as f:
            f.write(bat_content)
        print(f"Successfully created desktop launcher: {desktop_file_path}")
        return True
    except Exception as e:
        print(f"Error creating desktop launcher: {e}")
        return False

if __name__ == "__main__":
    create_desktop_shortcut()
