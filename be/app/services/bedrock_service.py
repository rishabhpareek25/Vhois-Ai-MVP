import json
import logging
import re
from typing import Any

from botocore.exceptions import ClientError

from app.aws_client import bedrock_runtime_client
from app.bedrock_model import get_mom_model_candidates, uses_inference_profile
from app.bedrock_selection import get_active_model_id, set_active_model_id
from app.config import get_settings
from app.services.bedrock_invoke import (
    BedrockInvokeError,
    invoke_text,
    probe_model as probe_runtime_model,
)
from app.services.bedrock_mantle import (
    MantleError,
    MantleHTTPError,
    chat_completion as mantle_chat,
    probe_model as probe_mantle_model,
)

settings = get_settings()
logger = logging.getLogger(__name__)

MOM_PROMPT_TEMPLATE = """You are an expert meeting analyst for Indian and global teams.
Convert the following transcript into professional Minutes of Meeting.
Return strict JSON only. Do not include markdown.

Language rules:
- The transcript may be in English, Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, or other Indian languages, or mixed (code-switching).
- Write the MOM in the SAME language(s) as the transcript. If the transcript is mostly Hindi, write Hindi; if English, write English; if mixed, you may use mixed professional language.
- Keep proper nouns, product names, and numbers as in the transcript.
- Do not translate to English unless the transcript is entirely in English.

Schema:
{{
"title": "",
"summary": "",
"attendees_detected": [],
"key_discussion_points": [],
"decisions": [],
"action_items": [
{{
"task": "",
"owner": "",
"deadline": null,
"priority": "low|medium|high"
}}
],
"risks_or_blockers": [],
"follow_up_questions": [],
"speaker_insights": [
{{
"speaker": "",
"main_points": [],
"sentiment": "neutral|positive|concerned|negative"
}}
],
"meeting_insights": {{
"overall_sentiment": "positive|neutral|negative|mixed",
"engagement_score": 0,
"decision_count": 0,
"action_count": 0,
"risk_level": "low|medium|high",
"behavioral_insights": [],
"response_analysis": {{
"positive_pct": 0,
"negative_pct": 0,
"neutral_pct": 0,
"summary": ""
}},
"key_themes": [],
"talk_balance": [{{"speaker": "", "share_pct": 0}}]
}}
}}

Rules:
- Do not hallucinate names.
- Use the provided speaker names only if available.
- If owner is unclear, use "Unassigned".
- If deadline is not mentioned, use null.
- Keep output professional and concise.
- Preserve important business context.

Include these sections in your output:
- summary: {include_summary}
- action_items: {include_action_items}
- decisions: {include_decisions}
- risks_or_blockers: {include_risks}
- speaker_insights: {include_speaker_insights}
- meeting_insights: {include_meeting_insights}

Transcript:
{transcript_text}
"""

SPEAKER_DETECT_PROMPT = """Identify real person names for each speaker ID from this meeting transcript.
Return strict JSON only. Use null when the name cannot be determined confidently from introductions or direct address.

Keys must be exactly: {speaker_ids}

Example: {{"SPEAKER_00": "Rahul", "SPEAKER_01": null}}

Transcript:
{transcript_text}
"""

MOM_FORMAT_PROMPTS: dict[str, tuple[str, str]] = {
    "newspaper": (
        "Newspaper Report",
        "Write a professional newspaper-style article (headline + dateline + 3-5 paragraphs) summarizing this meeting for a general audience. Use the same language as the transcript.",
    ),
    "executive_brief": (
        "Executive Brief",
        "Write a one-page executive brief: context, outcomes, decisions, risks, and recommended next steps. Bullet-friendly, C-suite tone.",
    ),
    "email_recap": (
        "Email Recap",
        "Write a concise follow-up email to all attendees summarizing the meeting, decisions, and action items with owners.",
    ),
    "bullet_brief": (
        "Bullet Brief",
        "Write an ultra-concise bullet-point brief (max 12 bullets) covering what happened, decisions, and next steps.",
    ),
    "social_post": (
        "LinkedIn Post",
        "Write a short professional LinkedIn post highlighting key outcomes and learnings from this meeting (max 280 words).",
    ),
}


def strip_markdown_fences(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def parse_llm_json(text: str) -> dict[str, Any]:
    if not text or not text.strip():
        raise ValueError("AI returned an empty response. Please try again.")
    cleaned = strip_markdown_fences(text)
    for candidate in (cleaned,):
        try:
            data = json.loads(candidate)
            if isinstance(data, dict):
                return data
        except json.JSONDecodeError:
            pass
    match = re.search(r"\{[\s\S]*\}", cleaned)
    if match:
        try:
            data = json.loads(match.group(0))
            if isinstance(data, dict):
                return data
        except json.JSONDecodeError:
            pass
    preview = cleaned[:200].replace("\n", " ")
    raise ValueError(f"AI returned invalid JSON. Try again. Preview: {preview!r}")


def _format_runtime_failure(errors: list[BedrockInvokeError]) -> str:
    lines = ["No Bedrock model could generate MOM. Tried:"]
    account_blocked = False
    iam_only = True
    for err in errors[:8]:
        lines.append(f"  - {err.model_id}: {err.code} — {err.message[:120]}")
        if err.is_account_blocked:
            account_blocked = True
        if not err.is_iam_denied:
            iam_only = False
    if len(errors) > 8:
        lines.append(f"  … and {len(errors) - 8} more")
    lines.append("")
    if account_blocked:
        lines.append(
            "Account-level fix: enable a model in Bedrock Model catalog, "
            "or use Bedrock Mantle (BEDROCK_MANTLE_API_KEY). "
            "See be/docs/BEDROCK_ACCOUNT_BLOCKED.md"
        )
    if iam_only or any(e.is_iam_denied for e in errors):
        lines.append("IAM fix: be/docs/vhois-ai-demo-s3-policy.json")
    lines.append(
        f"Region={settings.bedrock_region}. Run: python scripts/probe_bedrock_models.py"
    )
    return "\n".join(lines)


def _format_mantle_failure(err: MantleError) -> str:
    return (
        f"Bedrock Mantle failed for model {err.model_id} "
        f"(HTTP {err.status_code}): {err.message}. "
        "Check BEDROCK_MANTLE_API_KEY and BEDROCK_MANTLE_MODEL in be/.env"
    )


class BedrockService:
    def __init__(self) -> None:
        self.client = bedrock_runtime_client()

    def _uses_mantle(self) -> bool:
        return settings.bedrock_uses_mantle

    def _mantle_model(self) -> str:
        model = settings.bedrock_mantle_model
        if not model:
            raise ValueError("BEDROCK_MANTLE_MODEL is required when BEDROCK_MANTLE_API_KEY is set")
        return model

    def _models_to_try(self) -> list[str]:
        if self._uses_mantle():
            return [self._mantle_model()]
        active = get_active_model_id()
        if active:
            return [active]
        if settings.bedrock_auto_select:
            return get_mom_model_candidates()
        return [get_mom_model_candidates()[0]]

    def select_working_model(self) -> str | None:
        if self._uses_mantle():
            model_id = self._mantle_model()
            ok, err = probe_mantle_model(model_id)
            if ok:
                set_active_model_id(model_id)
                logger.info("Bedrock Mantle OK: model=%s", model_id)
                return model_id
            if err:
                logger.warning(_format_mantle_failure(err))
            return None

        errors: list[BedrockInvokeError] = []
        for model_id in get_mom_model_candidates():
            ok, err = probe_runtime_model(
                self.client,
                model_id,
                prefer_converse=settings.bedrock_use_converse,
            )
            if ok:
                set_active_model_id(model_id)
                logger.info("Bedrock auto-selected model: %s", model_id)
                return model_id
            if err:
                errors.append(err)
        if errors:
            logger.warning(_format_runtime_failure(errors))
        return None

    def generate_mom(
        self,
        transcript_text: str,
        include_summary: bool = True,
        include_action_items: bool = True,
        include_decisions: bool = True,
        include_risks: bool = True,
        include_speaker_insights: bool = True,
        include_meeting_insights: bool = True,
    ) -> dict[str, Any]:
        prompt = MOM_PROMPT_TEMPLATE.format(
            include_summary=include_summary,
            include_action_items=include_action_items,
            include_decisions=include_decisions,
            include_risks=include_risks,
            include_speaker_insights=include_speaker_insights,
            include_meeting_insights=include_meeting_insights,
            transcript_text=transcript_text,
        )

        if self._uses_mantle():
            try:
                return self._generate_mom_mantle(prompt)
            except ValueError as exc:
                if "401" in str(exc) or "403" in str(exc) or "expired" in str(exc).lower():
                    logger.warning("Mantle auth failed for MOM — trying Bedrock runtime")
                    return self._generate_mom_runtime(prompt)
                raise

        return self._generate_mom_runtime(prompt)

    def detect_speaker_names(self, transcript_text: str, speaker_ids: list[str]) -> dict[str, str]:
        if not speaker_ids:
            return {}
        prompt = SPEAKER_DETECT_PROMPT.format(
            speaker_ids=json.dumps(speaker_ids),
            transcript_text=transcript_text[:12000],
        )
        try:
            data = self._invoke_json(
                prompt,
                system="You identify speaker names from transcripts. Output valid JSON only.",
                max_tokens=512,
            )
        except Exception as exc:
            logger.warning("Speaker auto-detect failed: %s", exc)
            return {}
        if not isinstance(data, dict):
            return {}
        out: dict[str, str] = {}
        for sid in speaker_ids:
            val = data.get(sid)
            if val and str(val).strip().lower() not in ("null", "none", "unknown"):
                out[sid] = str(val).strip()
        return out

    def generate_format(self, transcript_text: str, format_type: str) -> dict[str, str]:
        spec = MOM_FORMAT_PROMPTS.get(format_type)
        if not spec:
            raise ValueError(f"Unknown format type: {format_type}")
        title, instruction = spec
        prompt = f"""{instruction}

Return strict JSON only:
{{"title": "{title}", "content": "..."}}

Transcript:
{transcript_text[:14000]}
"""
        data = self._invoke_json(
            prompt,
            system="You are a professional business writer. Output valid JSON only.",
            max_tokens=settings.bedrock_mantle_max_tokens,
        )
        return {
            "type": format_type,
            "title": str(data.get("title") or title),
            "content": str(data.get("content") or ""),
        }

    def generate_custom_content(self, transcript_text: str, user_prompt: str) -> dict[str, Any]:
        prompt = f"""Create content from this meeting transcript per the user request.
Return strict JSON only:
{{"title": "", "content": ""}}
Use markdown **bold** and bullet lists where helpful. Same language as transcript.

User request: {user_prompt}

Transcript:
{transcript_text[:14000]}
"""
        return self._invoke_json(
            prompt,
            system="You are a meeting content creator. Output valid JSON only.",
            max_tokens=settings.bedrock_mantle_max_tokens,
        )

    def generate_call_insights(
        self,
        transcript_text: str,
        *,
        insight_pack_key: str = "sales_call_review",
        user_prompt: str = "",
        analysis_depth: str = "standard",
        include_evidence: bool = True,
        include_coaching: bool = True,
        include_risk_events: bool = True,
    ) -> dict[str, Any]:
        pack_focus = {
            "sales_call_review": "sales conversion, objection handling, closing, buying signals, agent performance",
            "support_qa": "support quality, resolution, empathy, compliance, escalation handling",
            "collections_review": "payment commitment, hardship signals, compliance, negotiation outcomes",
            "compliance_watch": "regulatory compliance, disclosure, prohibited statements, risk events",
        }.get(insight_pack_key, "call quality and outcomes")

        extra = user_prompt.strip() or (
            "Analyze agent performance, customer sentiment, objections, risk events, "
            "compliance signals, coaching opportunities, and evidence-backed manager insights."
        )

        prompt = f"""You are an enterprise call intelligence analyst for managers.
Analyze this call transcript for surveillance-grade analytics.
Insight pack: {insight_pack_key} — focus on {pack_focus}.
Analysis depth: {analysis_depth}.
Include evidence snippets: {include_evidence}
Include coaching actions: {include_coaching}
Include risk events: {include_risk_events}

Manager request: {extra}

Return strict JSON only matching this schema (all numeric scores 0-100 unless percent):
{{
  "packKey": "{insight_pack_key}",
  "overallCallScore": 0,
  "agentPerformance": 0,
  "customerSentiment": 0,
  "riskEscalationIndex": 0,
  "resolutionProbability": 0,
  "complianceScore": 0,
  "sentimentTimeline": [
    {{"time": 0, "agentSentiment": 50, "customerSentiment": 50, "tension": 0}}
  ],
  "conversationBreakdown": {{
    "totalTalkTime": "MM:SS",
    "agentTalkPercent": 0,
    "customerTalkPercent": 0,
    "silencePercent": 0,
    "overlapPercent": 0,
    "longestMonologueSpeaker": "Agent|Customer",
    "longestMonologueDuration": "MM:SS",
    "averageResponseTime": "Xs"
  }},
  "agentQualitySignals": [{{"label": "", "value": "", "severity": "good|neutral|warning|bad"}}],
  "customerBehaviorSignals": [{{"label": "", "value": "", "severity": "good|neutral|warning|bad"}}],
  "keyInsights": [],
  "coachingOpportunities": [],
  "criticalMoments": [
    {{"id": "1", "time": "MM:SS", "event": "", "severity": "low|medium|high|critical", "note": "", "speaker": "", "quote": ""}}
  ],
  "outcomePrediction": {{
    "conversionLikelihood": 0,
    "conversionLabel": "",
    "escalationRisk": 0,
    "escalationLabel": "",
    "followUpUrgency": 0,
    "followUpLabel": "",
    "predictionConfidence": 0
  }},
  "managerSummary": "",
  "nextBestActions": [],
  "evidenceSnippets": [
    {{"id": "1", "quote": "", "time": "MM:SS", "speaker": "Agent|Customer", "sentiment": "positive|neutral|negative"}}
  ]
}}

Rules:
- Use REAL data derived from the transcript. Do not invent speakers not in transcript.
- sentimentTimeline: 8-16 points across call duration (time in seconds).
- agentQualitySignals: include talk-to-listen ratio, interruptions, filler words, empathy markers, script adherence where inferable.
- customerBehaviorSignals: objections, frustration, buying intent, escalation likelihood.
- criticalMoments: 3-6 timestamped events with severity.
- evidenceSnippets: 3-6 direct quotes with timestamps.
- Assume two-party call: first speaker often Agent, second Customer unless transcript indicates otherwise.

Transcript:
{transcript_text[:16000]}
"""
        return self._invoke_json(
            prompt,
            system="You are a call center QA and revenue intelligence analyst. Output valid JSON only.",
            max_tokens=settings.bedrock_mantle_max_tokens,
        )

    def generate_custom_insights(
        self, transcript_text: str, user_prompt: str
    ) -> dict[str, Any]:
        prompt = f"""Analyze this meeting transcript for the user's insight request.
Return strict JSON only:
{{
"title": "",
"summary": "",
"highlights": [],
"visualizations": [
  {{"type": "bar|pie|donut|kpi|line", "title": "", "labels": [], "values": [], "unit": ""}}
]
}}
Rules:
- Include 1-3 visualizations with REAL numeric data derived from the transcript (talk time %, sentiment counts, topic scores, KPIs).
- Choose chart type: bar for comparisons, pie/donut for proportions, kpi for 2-4 key numbers.
- labels and values arrays must match length.

User request: {user_prompt}

Transcript:
{transcript_text[:14000]}
"""
        return self._invoke_json(
            prompt,
            system="You are a data analyst for meetings. Output valid JSON with chart data.",
            max_tokens=settings.bedrock_mantle_max_tokens,
        )

    def _invoke_json(self, prompt: str, *, system: str, max_tokens: int = 4096) -> dict[str, Any]:
        if self._uses_mantle():
            model_id = self._mantle_model()
            try:
                text = mantle_chat(
                    model_id,
                    prompt,
                    max_tokens=max_tokens,
                    temperature=settings.bedrock_mantle_temperature,
                    system=system,
                )
                set_active_model_id(model_id)
                try:
                    return parse_llm_json(text)
                except ValueError:
                    text = mantle_chat(
                        model_id,
                        f"Output ONLY one valid JSON object. No markdown fences, no extra text.\n\n{prompt}",
                        max_tokens=max_tokens,
                        temperature=0.1,
                        system=system + " Reply with raw JSON only.",
                    )
                    return parse_llm_json(text)
            except MantleHTTPError as exc:
                if exc.status_code not in (401, 403):
                    raise ValueError(
                        _format_mantle_failure(
                            MantleError(exc.model_id, exc.status_code, exc.message)
                        )
                    ) from exc
                logger.warning("Mantle HTTP %s — falling back to Bedrock runtime", exc.status_code)

        errors: list[BedrockInvokeError] = []
        for model_id in self._models_to_try():
            try:
                text = invoke_text(
                    self.client,
                    model_id,
                    prompt,
                    max_tokens=max_tokens,
                    temperature=0.2,
                    prefer_converse=settings.bedrock_use_converse,
                )
                set_active_model_id(model_id)
                return parse_llm_json(text)
            except ClientError as exc:
                errors.append(
                    BedrockInvokeError(
                        model_id=model_id,
                        code=exc.response.get("Error", {}).get("Code", ""),
                        message=exc.response.get("Error", {}).get("Message", str(exc)),
                    )
                )
            except ValueError as exc:
                raise ValueError(str(exc)) from exc
        raise ValueError(_format_runtime_failure(errors))

    def _generate_mom_mantle(self, prompt: str) -> dict[str, Any]:
        model_id = self._mantle_model()
        try:
            text = mantle_chat(
                model_id,
                prompt,
                max_tokens=settings.bedrock_mantle_max_tokens,
                temperature=settings.bedrock_mantle_temperature,
                system="You are a meeting analyst. Output valid JSON only.",
            )
            set_active_model_id(model_id)
            return parse_llm_json(text)
        except MantleHTTPError as exc:
            raise ValueError(_format_mantle_failure(
                MantleError(exc.model_id, exc.status_code, exc.message)
            )) from exc
        except ValueError as exc:
            raise ValueError(str(exc)) from exc

    def _generate_mom_runtime(self, prompt: str) -> dict[str, Any]:
        errors: list[BedrockInvokeError] = []
        for model_id in self._models_to_try():
            try:
                text = invoke_text(
                    self.client,
                    model_id,
                    prompt,
                    max_tokens=2000,
                    temperature=0.2,
                    prefer_converse=settings.bedrock_use_converse,
                )
                set_active_model_id(model_id)
                return parse_llm_json(text)
            except ClientError as exc:
                err = BedrockInvokeError(
                    model_id=model_id,
                    code=exc.response.get("Error", {}).get("Code", ""),
                    message=exc.response.get("Error", {}).get("Message", str(exc)),
                )
                errors.append(err)
                logger.warning("Bedrock MOM failed for %s: %s", model_id, err.message[:160])
                if settings.bedrock_auto_select:
                    continue
                raise ValueError(self._single_model_error(err)) from exc
            except json.JSONDecodeError as exc:
                raise ValueError(f"Bedrock returned invalid JSON: {exc}") from exc
            except ValueError as exc:
                if "extract text" in str(exc).lower():
                    errors.append(
                        BedrockInvokeError(model_id=model_id, code="ParseError", message=str(exc))
                    )
                    if settings.bedrock_auto_select:
                        continue
                raise

        raise ValueError(_format_runtime_failure(errors))

    def _single_model_error(self, err: BedrockInvokeError) -> str:
        if err.is_account_blocked:
            hint = ""
            if uses_inference_profile(err.model_id):
                hint = " Try BEDROCK_MANTLE_API_KEY instead."
            return (
                f"Amazon Bedrock model access is not enabled in {settings.bedrock_region}.{hint} "
                f"({err.code}: {err.message})"
            )
        if err.is_iam_denied:
            return (
                "IAM user lacks bedrock:InvokeModel. Update be/docs/IAM_POLICY.md. "
                f"ModelId={err.model_id}. ({err.message})"
            )
        return f"Bedrock invoke failed: {err.code}: {err.message}"


bedrock_service = BedrockService()
