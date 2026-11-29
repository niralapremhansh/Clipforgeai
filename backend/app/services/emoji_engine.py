"""
ClipForge AI - Contextual Auto-Emoji Engine
Automatically injects engaging, viral-style emojis into subtitles based on
spoken words in English, Hindi, and Hinglish (ScaleReach & Clucap capability).
"""

import re
from typing import Any, Optional

KEYWORD_EMOJI_MAP: dict[str, str] = {
    # Wealth, Money, Success
    "money": "💰", "cash": "💵", "rich": "🤑", "wealth": "💎", "dollar": "💵", "dollars": "💵",
    "paisa": "💰", "rupee": "₹", "crore": "💰", "lakh": "💸", "profit": "📈",
    "business": "💼", "earn": "💸", "income": "💰", "investment": "📊",

    # Virality, Fire, Hype
    "viral": "🔥", "fire": "🔥", "trending": "🚀", "hot": "🔥", "crazy": "🤯",
    "shocking": "😱", "insane": "🤯", "unbelievable": "🤯", "boom": "💥",

    # Mistakes, Stop, Warnings
    "mistake": "❌", "wrong": "❌", "stop": "🛑", "never": "🚫", "danger": "⚠️",
    "warning": "⚠️", "fail": "📉", "loss": "📉", "galti": "❌", "mat": "🚫",
    "ruin": "💥", "destroy": "💥", "worst": "👎", "bad": "❌",

    # Secrets, Truth, Revelation
    "secret": "🤫", "hidden": "🔍", "truth": "👁️", "raaz": "🤫", "sach": "👁️",
    "reveal": "🔓", "unlock": "🔑", "hack": "⚡", "trick": "🪄", "method": "📋",

    # Mind, Brain, Thinking, Knowledge
    "think": "🤔", "brain": "🧠", "mind": "🧠", "smart": "💡", "idea": "💡",
    "learn": "📚", "study": "📖", "socho": "🤔", "dimag": "🧠", "gyan": "✨",
    "book": "📖", "read": "📚", "school": "🎓", "college": "🎓",

    # Growth, Speed, Energy
    "growth": "🚀", "scale": "📈", "fast": "⚡", "quick": "⚡", "speed": "🏎️", "car": "🏎️", "cars": "🏎️",
    "power": "💪", "strong": "💪", "energy": "⚡", "future": "🔮", "goal": "🎯",

    # Victory, Excellence, Number One
    "win": "🏆", "winner": "🏆", "success": "👑", "king": "👑", "best": "⭐",
    "first": "🥇", "number one": "🥇", "jeet": "🏆", "champion": "🥊",

    # Emotions & Social
    "love": "❤️", "heart": "❤️", "pyaar": "❤️", "happy": "😄", "sad": "😢",
    "funny": "😂", "laugh": "😂", "joke": "🤣", "friend": "🤝", "dost": "🤝",
    "people": "👥", "team": "👥", "audience": "👀", "look": "👀", "dekho": "👀",

    # Time & Questions
    "time": "⏱️", "clock": "⏰", "hour": "⏳", "samay": "⏱️", "waqt": "⏳",
    "why": "❓", "how": "❓", "what": "❓", "kyun": "❓", "kaise": "❓"
}

def get_emoji_for_word(word: str) -> Optional[str]:
    """Returns matching emoji for a clean word token."""
    clean = re.sub(r"[^\w]", "", word).lower()
    return KEYWORD_EMOJI_MAP.get(clean)

def enrich_segments_with_emojis(segments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Enriches transcript segments and word lists with contextual emojis.
    Only attaches emojis to trigger words to avoid subtitle clutter.
    """
    enriched = []
    for seg in segments:
        new_seg = dict(seg)
        words = seg.get("words", [])
        new_words = []
        seg_text_words = []

        for w in words:
            new_w = dict(w)
            raw_word = w.get("word", "")
            emoji = get_emoji_for_word(raw_word)

            if emoji:
                new_w["word"] = f"{raw_word} {emoji}"
                seg_text_words.append(f"{raw_word} {emoji}")
            else:
                seg_text_words.append(raw_word)

            new_words.append(new_w)

        new_seg["words"] = new_words
        if seg_text_words:
            new_seg["text"] = " ".join(seg_text_words)

        enriched.append(new_seg)

    return enriched
