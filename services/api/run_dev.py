"""Dev entry: force this package's `app` ahead of any global *.pth shadowing."""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# Prepend before site.addsitedir / *.pth paths win `import app`.
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)

if __name__ == "__main__":
    import uvicorn

    # Import after path fix so reload child also sees ROOT first via cwd+script.
    port = int(os.environ.get("API_PORT", "8000"))
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=port,
        reload=True,
        reload_dirs=[str(ROOT)],
        app_dir=str(ROOT),
    )
