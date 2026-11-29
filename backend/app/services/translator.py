"""
ClipForge AI - Multi-Language Subtitle Translation Service
Translates video transcripts and segment dialogues into 100+ global languages
(ScaleReach capability) using deep_translator with offline fallback.
"""

import logging
from typing import Any

logger = logging.getLogger("clipforge.translator")

# Common language codes mapping
LANGUAGE_NAMES = {
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "ja": "Japanese",
    "ar": "Arabic",
    "ru": "Russian",
    "pt": "Portuguese",
    "hi": "Hindi",
    "en": "English",
    "zh": "Chinese",
    "it": "Italian",
    "ko": "Korean"
}

def translate_text(text: str, target_lang: str, source_lang: str = "auto") -> str:
    """Translates a text block into the target language code."""
    if not text.strip():
        return text

    try:
        from deep_translator import GoogleTranslator
        translator = GoogleTranslator(source=source_lang, target=target_lang)
        translated = translator.translate(text)
        return translated or text
    except Exception as e:
        logger.warning(f"Translation network call failed, returning original text: {e}")
        return text

def translate_segments(segments: list[dict[str, Any]], target_lang: str) -> list[dict[str, Any]]:
    """
    Translates transcript segments while preserving start and end timestamps.
    Synthesizes translated word lists with interpolated word timing.
    """
    if not segments:
        return []

    translated_segments = []

    for seg in segments:
        orig_text = seg.get("text", "")
        start_t = seg.get("start", 0.0)
        end_t = seg.get("end", 1.0)
        duration = max(0.2, end_t - start_t)

        trans_text = translate_text(orig_text, target_lang=target_lang)
        words = trans_text.split()
        word_count = max(1, len(words))
        step = duration / word_count

        new_words = []
        for i, w in enumerate(words):
            w_start = round(start_t + (i * step), 2)
            w_end = round(start_t + ((i + 1) * step), 2)
            new_words.append({
                "word": w,
                "start": w_start,
                "end": w_end
            })

        new_seg = {
            "start": start_t,
            "end": end_t,
            "text": trans_text,
            "words": new_words
        }
        translated_segments.append(new_seg)

    return translated_segments
