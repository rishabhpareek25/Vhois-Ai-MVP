#!/usr/bin/env python3
"""Probe Bedrock Mantle or runtime models."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.bedrock_model import get_mom_model_candidates  # noqa: E402
from app.config import get_settings  # noqa: E402


def probe_mantle() -> int:
    from app.services.bedrock_mantle import list_models, probe_model

    settings = get_settings()
    print(f"Mantle base: {settings.bedrock_mantle_base_url}")
    print(f"Model (env): {settings.bedrock_mantle_model or '(unset)'}\n")

    try:
        models = list_models()
        print(f"Available models ({len(models)}):")
        for mid in models[:20]:
            print(f"  - {mid}")
        if len(models) > 20:
            print(f"  … and {len(models) - 20} more")
        print()
    except Exception as exc:
        print(f"Could not list models: {exc}\n")

    model = settings.bedrock_mantle_model
    if not model:
        print("Set BEDROCK_MANTLE_MODEL in be/.env to a model id from the list above.")
        return 1

    ok, err = probe_model(model)
    if ok:
        print(f"OK  {model}")
        print(f"\nConfigured in be/.env:\n  BEDROCK_MANTLE_MODEL={model}")
        return 0
    print(f"FAIL {model}: {err.status_code if err else '?'} — {err.message if err else '?'}")
    return 1


def probe_runtime() -> int:
    from app.aws_client import bedrock_runtime_client  # noqa: E402
    from app.services.bedrock_invoke import probe_model  # noqa: E402

    settings = get_settings()
    client = bedrock_runtime_client()
    print(f"Region: {settings.bedrock_region}")
    print(f"Primary: {settings.bedrock_model_id or '(auto)'}\n")

    for model_id in get_mom_model_candidates():
        ok, err = probe_model(
            client, model_id, prefer_converse=settings.bedrock_use_converse
        )
        if ok:
            print(f"OK  {model_id}")
            print(f"\nSet in be/.env:\n  BEDROCK_MODEL_ID={model_id}")
            return 0
        code = err.code if err else "?"
        msg = (err.message[:100] if err else "") if err else ""
        print(f"FAIL {model_id}: {code} — {msg}")

    print("\nNo runtime model worked. Try Bedrock Mantle — set BEDROCK_MANTLE_API_KEY.")
    return 1


def main() -> int:
    settings = get_settings()
    if settings.bedrock_uses_mantle:
        return probe_mantle()
    return probe_runtime()


if __name__ == "__main__":
    raise SystemExit(main())
