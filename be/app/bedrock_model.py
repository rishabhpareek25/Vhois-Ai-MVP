"""Bedrock model IDs, inference profiles, and cheap fallback candidates."""

from __future__ import annotations

from app.config import get_settings

# Cross-region inference profile IDs (use as modelId for Invoke/Converse).
# https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-support.html
_REGION_INFERENCE_PROFILE: dict[str, str] = {
    "ap-south-1": "apac.amazon.nova-micro-v1:0",
    "ap-southeast-1": "apac.amazon.nova-micro-v1:0",
    "ap-southeast-2": "apac.amazon.nova-micro-v1:0",
    "ap-northeast-1": "apac.amazon.nova-micro-v1:0",
    "ap-northeast-2": "apac.amazon.nova-micro-v1:0",
    "us-east-1": "us.amazon.nova-micro-v1:0",
    "us-east-2": "us.amazon.nova-micro-v1:0",
    "us-west-2": "us.amazon.nova-micro-v1:0",
    "eu-central-1": "eu.amazon.nova-micro-v1:0",
    "eu-west-1": "eu.amazon.nova-micro-v1:0",
    "eu-west-2": "eu.amazon.nova-micro-v1:0",
    "eu-west-3": "eu.amazon.nova-micro-v1:0",
}

# Cheap text models to try when the primary model fails (order matters).
# Enable models in Bedrock console → Model catalog → open model → enable access.
_CHEAP_CANDIDATES_BY_REGION_PREFIX: list[tuple[str, list[str]]] = [
    (
        "ap-",
        [
            "amazon.nova-lite-v1:0",
            "anthropic.claude-3-5-haiku-20241022-v1:0",
            "anthropic.claude-3-haiku-20240307-v1:0",
            "amazon.nova-pro-v1:0",
            "mistral.mistral-7b-instruct-v0:2",
            "meta.llama3-8b-instruct-v1:0",
            "apac.amazon.nova-micro-v1:0",
            "amazon.nova-micro-v1:0",
        ],
    ),
    (
        "us-",
        [
            # Nova Lite: 200+ langs; Hindi in optimized set — best AWS value for Indic MOM
            "amazon.nova-lite-v1:0",
            "anthropic.claude-3-5-haiku-20241022-v1:0",
            "anthropic.claude-3-haiku-20240307-v1:0",
            "amazon.nova-pro-v1:0",
            "mistral.mistral-7b-instruct-v0:2",
            "meta.llama3-8b-instruct-v1:0",
            "us.amazon.nova-micro-v1:0",
            "amazon.nova-micro-v1:0",
        ],
    ),
    (
        "eu-",
        [
            "amazon.nova-lite-v1:0",
            "mistral.mistral-7b-instruct-v0:2",
            "meta.llama3-8b-instruct-v1:0",
            "anthropic.claude-3-haiku-20240307-v1:0",
            "eu.amazon.nova-micro-v1:0",
            "amazon.nova-micro-v1:0",
        ],
    ),
]

_DEFAULT_CHEAP_CANDIDATES = [
    "amazon.nova-lite-v1:0",
    "mistral.mistral-7b-instruct-v0:2",
    "meta.llama3-8b-instruct-v1:0",
    "anthropic.claude-3-haiku-20240307-v1:0",
    "amazon.nova-micro-v1:0",
]


def resolve_bedrock_model_id() -> str:
    """Primary model from env or region default inference profile."""
    settings = get_settings()
    if settings.bedrock_model_id:
        return settings.bedrock_model_id
    return _REGION_INFERENCE_PROFILE.get(
        settings.bedrock_region, "amazon.nova-lite-v1:0"
    )


def default_primary_model_for_region(region: str) -> str:
    """Recommended cheap primary model (foundation, not profile)."""
    for prefix, candidates in _CHEAP_CANDIDATES_BY_REGION_PREFIX:
        if region.startswith(prefix):
            return candidates[0]
    return "amazon.nova-lite-v1:0"


def uses_inference_profile(model_id: str) -> bool:
    return bool(
        model_id
        and model_id.startswith(("apac.", "us.", "eu.", "global."))
    )


def _region_fallback_candidates(region: str) -> list[str]:
    for prefix, candidates in _CHEAP_CANDIDATES_BY_REGION_PREFIX:
        if region.startswith(prefix):
            return list(candidates)
    return list(_DEFAULT_CHEAP_CANDIDATES)


def get_mom_model_candidates() -> list[str]:
    """
    Ordered list of model IDs to try for MOM generation.
    Primary (BEDROCK_MODEL_ID) first, then BEDROCK_FALLBACK_MODEL_IDS, then defaults.
    """
    settings = get_settings()
    seen: set[str] = set()
    ordered: list[str] = []

    def add(mid: str) -> None:
        mid = mid.strip()
        if mid and mid not in seen:
            seen.add(mid)
            ordered.append(mid)

    add(resolve_bedrock_model_id())
    for mid in settings.bedrock_fallback_model_ids:
        add(mid)
    for mid in _region_fallback_candidates(settings.bedrock_region):
        add(mid)
    profile = _REGION_INFERENCE_PROFILE.get(settings.bedrock_region)
    if profile:
        add(profile)

    return ordered
