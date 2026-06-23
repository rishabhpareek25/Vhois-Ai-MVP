import re
from typing import Any


def format_timestamp(seconds: float) -> str:
    total_seconds = max(0, int(seconds))
    minutes = total_seconds // 60
    secs = total_seconds % 60
    return f"{minutes:02d}:{secs:02d}"


def default_speaker_label(speaker_id: str) -> str:
    match = re.match(r"SPEAKER_(\d+)", speaker_id, re.IGNORECASE)
    if match:
        return f"Speaker {int(match.group(1)) + 1}"
    return speaker_id


def resolve_display_speaker(speaker_id: str, speaker_map: dict[str, str]) -> str:
    if speaker_id in speaker_map and speaker_map[speaker_id]:
        return speaker_map[speaker_id]
    return default_speaker_label(speaker_id)


def merge_consecutive_segments(segments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Combine back-to-back segments from the same speaker into one block."""
    if not segments:
        return []
    merged: list[dict[str, Any]] = []
    current = dict(segments[0])
    for segment in segments[1:]:
        if segment.get("speaker") == current.get("speaker"):
            current["end"] = segment.get("end", current.get("end", 0.0))
            combined = f"{current.get('text', '').strip()} {segment.get('text', '').strip()}".strip()
            current["text"] = combined
        else:
            merged.append(current)
            current = dict(segment)
    merged.append(current)
    return merged


def enrich_transcript_segments(
    segments: list[dict[str, Any]], speaker_map: dict[str, str]
) -> list[dict[str, Any]]:
    enriched: list[dict[str, Any]] = []
    for segment in segments:
        speaker = segment.get("speaker", "SPEAKER_00")
        enriched.append(
            {
                "start": segment.get("start", 0.0),
                "end": segment.get("end", 0.0),
                "startLabel": format_timestamp(segment.get("start", 0.0)),
                "endLabel": format_timestamp(segment.get("end", 0.0)),
                "speaker": speaker,
                "displaySpeaker": resolve_display_speaker(speaker, speaker_map),
                "text": segment.get("text", ""),
            }
        )
    return enriched


def build_compact_transcript_text(
    segments: list[dict[str, Any]], speaker_map: dict[str, str]
) -> str:
    merged = merge_consecutive_segments(segments)
    lines: list[str] = []
    for segment in merged:
        speaker = resolve_display_speaker(segment.get("speaker", "SPEAKER_00"), speaker_map)
        start_label = format_timestamp(segment.get("start", 0.0))
        end_label = format_timestamp(segment.get("end", 0.0))
        text = segment.get("text", "").strip()
        if text:
            lines.append(f"[{start_label} - {end_label}] {speaker}: {text}")
    return "\n".join(lines)


def extract_unique_speakers(segments: list[dict[str, Any]]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for segment in segments:
        speaker = segment.get("speaker", "")
        if speaker and speaker not in seen:
            seen.add(speaker)
            ordered.append(speaker)
    return ordered


def extract_self_introduced_names(segments: list[dict[str, Any]]) -> dict[str, str]:
    """Assign names from self-introductions to the speaker who said them."""
    patterns = [
        re.compile(r"मेरा\s+नाम\s+(.+?)\s+है", re.UNICODE),
        re.compile(
            r"(?i)(?:mera naam|my name is|i am|i'm|this is|naam hai)\s+"
            r"([\u0900-\u097FA-Za-z][\u0900-\u097FA-Za-z\s]{1,48}?)"
            r"(?:\s+(?:hai|here|and|\.|,|$)|$)",
            re.UNICODE,
        ),
        re.compile(r"(?i)call me\s+([\w\s\u0900-\u097F]{2,40})", re.UNICODE),
    ]
    out: dict[str, str] = {}
    for segment in segments:
        speaker = segment.get("speaker", "")
        if not speaker:
            continue
        text = (segment.get("text") or "").strip()
        if not text:
            continue
        for pattern in patterns:
            match = pattern.search(text)
            if not match:
                continue
            name = re.sub(r"\s+", " ", match.group(1).strip(" .,;"))
            if len(name) >= 2 and name.lower() not in ("null", "none", "unknown") and is_latin_speaker_name(name):
                out[speaker] = name
            break
    return out


def merge_speaker_maps(existing: dict[str, str], detected: dict[str, str]) -> dict[str, str]:
    """Keep manual names; fill only empty speaker slots from auto-detection."""
    merged = dict(existing or {})
    for speaker_id, name in (detected or {}).items():
        cleaned = (name or "").strip()
        if (
            cleaned
            and cleaned.lower() not in ("null", "none", "unknown")
            and is_latin_speaker_name(cleaned)
            and not merged.get(speaker_id)
        ):
            merged[speaker_id] = cleaned
    return merged


def is_latin_speaker_name(name: str) -> bool:
    letters = [c for c in name if c.isalpha()]
    if not letters:
        return False
    latin = sum(1 for c in letters if ord(c) < 128)
    return latin / len(letters) >= 0.85


def english_only_speaker_map(speaker_map: dict[str, str]) -> dict[str, str]:
    """Drop non-Latin names so AI detection can fill English romanized names."""
    return {
        k: (v if is_latin_speaker_name(v) else "")
        for k, v in (speaker_map or {}).items()
    }


def remap_mom_speaker_names(mom: dict[str, Any], speaker_map: dict[str, str]) -> dict[str, Any]:
    """Apply current speaker names to stored MOM text fields."""
    if not speaker_map:
        return mom

    replacements: dict[str, str] = {}
    for speaker_id, name in speaker_map.items():
        if not name:
            continue
        replacements[default_speaker_label(speaker_id)] = name
        replacements[speaker_id] = name

    def swap(text: str) -> str:
        out = text
        for old, new in replacements.items():
            if old != new:
                out = out.replace(old, new)
        return out

    result = dict(mom)
    for field in ("title", "summary"):
        if isinstance(result.get(field), str):
            result[field] = swap(result[field])

    for key in ("attendees_detected", "key_discussion_points", "decisions", "risks_or_blockers", "follow_up_questions"):
        if isinstance(result.get(key), list):
            result[key] = [swap(str(v)) for v in result[key]]

    if isinstance(result.get("action_items"), list):
        for item in result["action_items"]:
            if isinstance(item, dict) and isinstance(item.get("owner"), str):
                item["owner"] = swap(item["owner"])
            if isinstance(item, dict) and isinstance(item.get("task"), str):
                item["task"] = swap(item["task"])

    if isinstance(result.get("speaker_insights"), list):
        for item in result["speaker_insights"]:
            if isinstance(item, dict) and isinstance(item.get("speaker"), str):
                item["speaker"] = swap(item["speaker"])
            if isinstance(item, dict) and isinstance(item.get("main_points"), list):
                item["main_points"] = [swap(str(p)) for p in item["main_points"]]

    if isinstance(result.get("formats"), list):
        for fmt in result["formats"]:
            if isinstance(fmt, dict) and isinstance(fmt.get("content"), str):
                fmt["content"] = swap(fmt["content"])

    insights = result.get("meeting_insights")
    if isinstance(insights, dict):
        if isinstance(insights.get("behavioral_insights"), list):
            insights["behavioral_insights"] = [swap(str(v)) for v in insights["behavioral_insights"]]
        if isinstance(insights.get("key_themes"), list):
            insights["key_themes"] = [swap(str(v)) for v in insights["key_themes"]]
        if isinstance(insights.get("talk_balance"), list):
            for row in insights["talk_balance"]:
                if isinstance(row, dict) and isinstance(row.get("speaker"), str):
                    row["speaker"] = swap(row["speaker"])

    user_edits = result.get("user_edits")
    if isinstance(user_edits, dict):
        result["user_edits"] = _remap_user_edits_dict(user_edits, swap)

    return result


def _remap_user_edits_dict(user_edits: dict[str, Any], swap: Any) -> dict[str, Any]:
    out = dict(user_edits)
    for prose_key in ("summary", "whatsapp_summary", "email_draft", "press_note"):
        block = out.get(prose_key)
        if isinstance(block, dict) and isinstance(block.get("note"), str):
            block["note"] = swap(block["note"])

    for list_key in ("key_discussion_points", "decisions", "risks_or_blockers"):
        if isinstance(out.get(list_key), list):
            out[list_key] = [
                {**item, "text": swap(str(item.get("text", "")))}
                if isinstance(item, dict)
                else item
                for item in out[list_key]
            ]

    if isinstance(out.get("action_items"), list):
        for item in out["action_items"]:
            if isinstance(item, dict):
                if isinstance(item.get("task"), str):
                    item["task"] = swap(item["task"])
                if isinstance(item.get("owner"), str):
                    item["owner"] = swap(item["owner"])

    ins = out.get("insights")
    if isinstance(ins, dict):
        if isinstance(ins.get("managerSummary"), dict) and isinstance(ins["managerSummary"].get("note"), str):
            ins["managerSummary"]["note"] = swap(ins["managerSummary"]["note"])
        for list_key in ("keyInsights", "coachingOpportunities", "nextBestActions"):
            if isinstance(ins.get(list_key), list):
                ins[list_key] = [
                    {**item, "text": swap(str(item.get("text", "")))}
                    if isinstance(item, dict)
                    else item
                    for item in ins[list_key]
                ]
        out["insights"] = ins

    return out
