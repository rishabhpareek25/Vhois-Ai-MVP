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


def merge_speaker_maps(existing: dict[str, str], detected: dict[str, str]) -> dict[str, str]:
    """Keep manual names; fill only empty speaker slots from auto-detection."""
    merged = dict(existing or {})
    for speaker_id, name in (detected or {}).items():
        cleaned = (name or "").strip()
        if cleaned and cleaned.lower() not in ("null", "none", "unknown") and not merged.get(speaker_id):
            merged[speaker_id] = cleaned
    return merged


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

    return result
