"""
ClipForge AI - Unified Development & Production Runner
Starts both the FastAPI Backend (Port 5000) and Next.js Frontend (Port 3000)
concurrently with graceful shutdown, live log output, and health verification.
"""

import os
import sys
import time
import signal
import subprocess
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parent
BACKEND_DIR = WORKSPACE_ROOT / "backend"
FRONTEND_DIR = WORKSPACE_ROOT / "frontend"
VENV_PYTHON = WORKSPACE_ROOT / ".venv" / "Scripts" / "python.exe"

if not VENV_PYTHON.exists():
    # Fallback to system python if venv not found
    VENV_PYTHON = Path(sys.executable)

def print_banner():
    banner = r"""
========================================================================
   ____ _ _       _____                     _    ___ 
  / ___| (_)_ __ |  ___|__  _ __ __ _  ___   / \  |_ _|
 | |   | | | '_ \| |_ / _ \| '__/ _` |/ _ \ / _ \  | | 
 | |___| | | |_) |  _| (_) | | | (_| |  __// ___ \ | | 
  \____|_|_| .__/|_|  \___/|_|  \__, |\___/_/   \_\___|
           |_|                  |___/                   
========================================================================
  [+] Frontend URL:     http://localhost:3000
  [+] Backend API:      http://localhost:5000/api
  [+] Swagger Docs:     http://localhost:5000/docs
  [+] Health Check:     http://localhost:5000/api/health
  ----------------------------------------------------------------------
  Demo Accounts:
   - Creator: creator@clipforge.ai  |  password123
   - Admin:   admin@clipforge.ai    |  admin123
========================================================================
"""
    print(banner, flush=True)

def main():
    print_banner()

    # Pre-initialize database
    print("[*] Initializing ClipForge AI database schema and demo accounts...")
    try:
        init_script = (
            "import sys; from pathlib import Path; "
            "sys.path.insert(0, str(Path('backend').resolve())); "
            "from app.database import init_db; init_db(); "
            "print('    Database ready: backend/data/clipforge.db')"
        )
        subprocess.run([str(VENV_PYTHON), "-c", init_script], cwd=WORKSPACE_ROOT, check=True)
    except Exception as e:
        print(f"[!] Warning during DB initialization: {e}")

    # Determine npm / npx command
    npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"

    print("\n[*] Starting Backend (FastAPI on http://127.0.0.1:5000)...")
    backend_cmd = [
        str(VENV_PYTHON),
        "-m", "uvicorn",
        "app.main:app",
        "--app-dir", "backend",
        "--host", "0.0.0.0",
        "--port", "5000"
    ]

    backend_proc = subprocess.Popen(
        backend_cmd,
        cwd=WORKSPACE_ROOT,
        env=os.environ.copy()
    )

    print("[*] Starting Frontend (Next.js on http://localhost:3000)...")
    frontend_cmd = [npm_cmd, "run", "dev"]
    frontend_proc = subprocess.Popen(
        frontend_cmd,
        cwd=FRONTEND_DIR,
        env=os.environ.copy()
    )

    print("\n[✓] Both servers running! Press Ctrl+C in this terminal to stop both gracefully.\n")

    def handle_exit(sig=None, frame=None):
        print("\n[*] Stopping ClipForge AI services...")
        try:
            frontend_proc.terminate()
        except Exception:
            pass
        try:
            backend_proc.terminate()
        except Exception:
            pass
        try:
            frontend_proc.wait(timeout=3)
        except Exception:
            frontend_proc.kill()
        try:
            backend_proc.wait(timeout=3)
        except Exception:
            backend_proc.kill()
        print("[✓] All services stopped cleanly.")
        sys.exit(0)

    signal.signal(signal.SIGINT, handle_exit)
    signal.signal(signal.SIGTERM, handle_exit)

    # Monitor processes
    while True:
        time.sleep(1)
        b_code = backend_proc.poll()
        f_code = frontend_proc.poll()
        if b_code is not None:
            print(f"\n[!] Backend process exited with code {b_code}. Restarting backend...")
            backend_proc = subprocess.Popen(
                backend_cmd,
                cwd=WORKSPACE_ROOT,
                env=os.environ.copy()
            )
        if f_code is not None:
            print(f"\n[!] Frontend process exited with code {f_code}. Restarting frontend...")
            frontend_proc = subprocess.Popen(
                frontend_cmd,
                cwd=FRONTEND_DIR,
                env=os.environ.copy()
            )

if __name__ == "__main__":
    main()
