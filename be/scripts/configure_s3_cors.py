#!/usr/bin/env python3
"""One-shot: apply S3 bucket CORS from be/.env. Run from be/ with venv active."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.s3_setup import ensure_bucket_cors  # noqa: E402

if __name__ == "__main__":
    ensure_bucket_cors()
    print("S3 CORS configured successfully.")
