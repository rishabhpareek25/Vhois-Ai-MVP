"""Probe LLM backend on startup."""

import logging

from app.bedrock_model import get_mom_model_candidates, resolve_bedrock_model_id
from app.bedrock_selection import get_active_model_id
from app.config import get_settings
from app.services.bedrock_service import bedrock_service

logger = logging.getLogger(__name__)


def probe_bedrock() -> None:
    settings = get_settings()

    if settings.bedrock_uses_mantle:
        logger.info(
            "Bedrock Mantle: base=%s model=%s",
            settings.bedrock_mantle_base_url,
            settings.bedrock_mantle_model or "(unset)",
        )
        if not settings.bedrock_mantle_model:
            logger.warning(
                "Set BEDROCK_MANTLE_MODEL in be/.env — MOM will fail until configured"
            )
            return
        working = bedrock_service.select_working_model()
        if working:
            logger.info("Bedrock Mantle OK: model=%s", working)
        else:
            logger.warning(
                "Bedrock Mantle probe failed. Check BEDROCK_MANTLE_API_KEY and "
                "BEDROCK_MANTLE_MODEL. Run: python scripts/probe_bedrock_models.py"
            )
        return

    primary = resolve_bedrock_model_id()
    logger.info(
        "Bedrock runtime: region=%s primary=%s auto_select=%s candidates=%s",
        settings.bedrock_region,
        primary,
        settings.bedrock_auto_select,
        len(get_mom_model_candidates()),
    )
    if settings.bedrock_auto_select:
        working = bedrock_service.select_working_model()
        if working:
            logger.info("Bedrock OK: region=%s modelId=%s", settings.bedrock_region, working)
            return
        if get_active_model_id():
            return
    else:
        from app.aws_client import bedrock_runtime_client
        from app.services.bedrock_invoke import probe_model

        client = bedrock_runtime_client()
        ok, err = probe_model(client, primary, prefer_converse=settings.bedrock_use_converse)
        if ok:
            logger.info("Bedrock OK: region=%s modelId=%s", settings.bedrock_region, primary)
            return
        if err:
            logger.warning(
                "Bedrock probe failed: region=%s modelId=%s %s: %s",
                settings.bedrock_region,
                primary,
                err.code,
                err.message[:200],
            )

    logger.warning(
        "Bedrock MOM unavailable. Use BEDROCK_MANTLE_API_KEY or run "
        "python scripts/probe_bedrock_models.py"
    )
