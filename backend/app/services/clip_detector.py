"""
ClipForge AI - Intelligent Deep Hooking & Viral Highlights Engine
Scans long-form video transcripts to extract the highest retention, most impactful clips:
- Deep multi-category hooking analysis (Curiosity gaps, controversy, shock exclamations, storytelling, questions)
- Negative filler suppression (prevents cutting clips on 'um', 'you know', 'so yeah basically', 'haan to')
- Punchline & climax boundary detection (ensures clips conclude on high-impact payoffs, laughter, or realizations)
- Conversational debate dynamics & contrast scoring (rapid back-and-forth, numbers, surprise twists)
- Sweet-spot pacing & non-maximum suppression (NMS) for YouTube Shorts, Instagram Reels, and TikTok.
"""

import re
from typing import Any, Optional

# 1. High-Curiosity Gap & Intrigue Patterns (English, Hindi, Hinglish)
CURIOSITY_HOOK_PATTERNS = [
    r"\bwhy\b", r"\bthe secret\b", r"\bnever\b", r"\balways\b",
    r"\bstop doing\b", r"\bmost people don't\b", r"\bthe truth about\b", r"\bif you want\b",
    r"\bhere is how\b", r"\bnumber one\b", r"\bthis is why\b", r"\bi realized\b",
    r"\bthe biggest mistake\b", r"\bwhat happens when\b", r"\bdon't make this\b",
    r"\bnobody talks about\b", r"\bthe dark side of\b", r"\bwatch till the end\b",
    r"\bpay attention\b", r"\brule number\b", r"\bproven formula\b",
    r"क्यों", r"सच यह है", r"कभी मत", r"सीक्रेट", r"सबसे बड़ा", r"ध्यान से सुनो",
    r"ये गलती मत करना", r"क्या आप जानते हैं", r"तीन बातें", r"पहली बात", r"यह सीख लो",
    r"kisi ko nahi pata", r"sach ye hai", r"ye galti mat karna", r"dhyan se suno",
    r"asli baat ye hai", r"ye jaan lo", r"ek baat batau", r"kabhi socha hai"
]

# 2. Controversy, Debate & Bold Unpopular Opinions
CONTROVERSY_HOOK_PATTERNS = [
    r"\bcompletely wrong\b", r"\bbiggest lie\b", r"\bi disagree\b", r"\bstop believing\b",
    r"\bunpopular opinion\b", r"\bscam\b", r"\bgarbage\b", r"\btotal waste\b",
    r"\btoxic\b", r"\bthe real problem\b", r"\beveryone is lying\b",
    r"बिल्कुल गलत", r"सबसे बड़ा झूठ", r"धोखा", r"स्कैम", r"मैं नहीं मानता",
    r"bilkul galat", r"sabse bada jhooth", r"dhokha", r"scam hai"
]

# 3. Emotional Spikes, Shock & Exclamations
SHOCK_HOOK_PATTERNS = [
    r"\bwhat the heck\b", r"\bare you serious\b", r"\bunbelievable\b", r"\binsane\b",
    r"\boh my god\b", r"\bno way\b", r"\bcrazy\b", r"\bshocking\b", r"\bdisaster\b",
    r"अरे यार", r"क्या बोल रहे हो", r"पागल हो क्या", r"दिमाग खराब", r"कमाल है", r"हैरान",
    r"arey yaar", r"kya bol rahe ho", r"pagal ho kya", r"bhai ye kya hai", r"hosh ud gaye"
]

# 4. Storytelling & Narrative Intrigue Starters
STORY_HOOK_PATTERNS = [
    r"\bone time\b", r"\ba few years ago\b", r"\bwhen i was\b", r"\bthe day that\b",
    r"\bthe craziest thing happened\b", r"\bi will never forget\b", r"\bback in\b",
    r"एक बार क्या हुआ", r"जब मैं पहली बार", r"मेरी ज़िन्दगी बदल गई", r"कभी नहीं भूल सकता",
    r"ek baar kya hua", r"jab mai pehli baar", r"mujhe yaad hai"
]

# 5. Negative Filler Openers (severely penalized if clip starts with these)
FILLER_STARTS = [
    r"^\s*(you know|like i said|yeah basically|um|uh|so basically|okay so|right|i guess|anyway|well you see)",
    r"^\s*(मतलब|हाँ तो|ठीक है|अच्छा तो|मतलब की|वैसे तो)",
    r"^\s*(haan to|matlab|theek hai|achha to|toh basically)"
]

# 6. Punchlines, Climax & Resolution Markers (bonus if clip concludes on these)
PAYOFF_MARKERS = [
    r"\b(that's why|and that was it|boom|and that's the truth|the bottom line|game over|moral of the story|and that's how it ended|and guess what|that's the point)\b",
    r"(और बात खत्म|हंसने लगे|मजाक|नतीजा ये निकला|यही सच है|और खेल खत्म|बात समझ आई|खेल खत्म)",
    r"(aur baat khatam|hasne lage|aur khel khatam|aur yahi sach hai|aur pata hai kya hua|khel khatam)"
]

# 7. High-Value Curiosity & Commercial Keywords
VIRAL_KEYWORDS = [
    "secret", "mistake", "hack", "truth", "money", "growth", "fail", "success",
    "rule", "proven", "danger", "warning", "strategy", "free", "viral", "million",
    "crore", "dollar", "lakh", "invest", "ai", "chatgpt", "future", "genius", "power",
    "सीक्रेट", "गलती", "सफलता", "पैसा", "सच्चाई", "तरीका", "नियम", "फायदा", "करोड़", "लाख",
    "kamyabi", "paisa", "karod", "lakh", "ameer", "crore"
]

def clean_text(text: str) -> str:
    """Removes extra whitespace and normalizes text."""
    return re.sub(r"\s+", " ", text).strip()

def evaluate_deep_hook(first_segment_text: str) -> tuple[int, str]:
    """
    Evaluates opening hook strength (0-30 points) with deep semantic scoring.
    Checks curiosity gaps, shock markers, controversies, and penalizes filler starts.
    """
    text_clean = clean_text(first_segment_text)
    text_lower = text_clean.lower()
    score = 12
    reasons = []

    # Check for negative conversational filler start (-12 penalty)
    is_filler = False
    for pat in FILLER_STARTS:
        if re.search(pat, text_lower, re.IGNORECASE):
            score -= 12
            reasons.append("starts on conversational filler (low retention)")
            is_filler = True
            break

    # 1. Question Opener (+9 points)
    if "?" in text_clean or any(text_lower.startswith(q) for q in ["what", "why", "how", "who", "when", "is", "are", "do", "does", "did", "can", "have", "क्या", "क्यों", "कैसे"]):
        score += 9
        reasons.append("engaging question opener")

    # 2. Curiosity Gap Trigger (+8 points)
    for pat in CURIOSITY_HOOK_PATTERNS:
        if re.search(pat, text_lower, re.IGNORECASE):
            score += 8
            matched = pat.replace(r"\b", "").replace("\\", "")
            reasons.append(f"high-intrigue hook ('{matched}')")
            break

    # 3. Controversy / Bold Claim (+8 points)
    for pat in CONTROVERSY_HOOK_PATTERNS:
        if re.search(pat, text_lower, re.IGNORECASE):
            score += 8
            matched = pat.replace(r"\b", "").replace("\\", "")
            reasons.append(f"controversial statement ('{matched}')")
            break

    # 4. Shock / High Emotion (+7 points)
    for pat in SHOCK_HOOK_PATTERNS:
        if re.search(pat, text_lower, re.IGNORECASE):
            score += 7
            matched = pat.replace(r"\b", "").replace("\\", "")
            reasons.append(f"emotional spike ('{matched}')")
            break

    # 5. Storytelling Starter (+6 points)
    for pat in STORY_HOOK_PATTERNS:
        if re.search(pat, text_lower, re.IGNORECASE):
            score += 6
            reasons.append("storytelling narrative opening")
            break

    # Punchy brevity bonus: Short hook under 12 words with punctuation
    if not is_filler and len(text_clean.split()) <= 12 and text_clean.endswith((".", "!", "?", "।")):
        score += 4
        reasons.append("concise punchy hook")

    score = min(30, max(5, score))
    desc = " | ".join(reasons) if reasons else "Standard dialogue opening"
    return score, desc

def evaluate_punchline_and_payoff(segments: list[dict[str, Any]]) -> tuple[int, str]:
    """
    Evaluates standalone thought completeness & climax payoff (0-25 points).
    Ensures clip finishes cleanly on a punchline, laughter, or definitive thought.
    """
    if not segments:
        return 5, "No segments available"

    first_text = segments[0]["text"].strip()
    last_text = segments[-1]["text"].strip()
    last_lower = last_text.lower()
    score = 16
    reasons = []

    # Penalty if starting with dangling lowercase conjunction
    hanging_starts = ["and", "or", "but", "so", "because", "also", "aur", "lekin", "kyunki", "ki"]
    first_word = first_text.split()[0].lower() if first_text.split() else ""
    if first_word in hanging_starts:
        score -= 6
        reasons.append("starts on conjunction")

    # Climax / Punchline marker bonus (+7 points)
    has_payoff = False
    for pat in PAYOFF_MARKERS:
        if re.search(pat, last_lower, re.IGNORECASE):
            score += 7
            reasons.append("concludes on punchline / takeaway")
            has_payoff = True
            break

    # Terminal sentence punctuation check
    if last_text.endswith(("!", "!", "।")):
        score += 6
        reasons.append("high-impact exclamation climax")
    elif last_text.endswith((".", "?")):
        score += 5
        reasons.append("finishes on clean sentence closure")
    else:
        # Hanging ending penalty
        score -= 7
        reasons.append("ends mid-sentence")

    # Hanging ending words penalty (e.g. "because", "and", "ki", "aur")
    last_word = last_text.split()[-1].lower() if last_text.split() else ""
    if last_word in ["and", "or", "but", "so", "because", "aur", "ki", "kyunki", "lekin"]:
        score -= 6
        reasons.append("trails off on dangling connector")

    score = min(25, max(4, score))
    desc = " | ".join(reasons) if reasons else "Clean narrative closure"
    return score, desc

def evaluate_dialogue_and_contrast(candidate_segments: list[dict[str, Any]]) -> tuple[int, str]:
    """
    Evaluates conversational dynamic, contrast markers, and numbers (0-15 points).
    Rapid debates, twists, and high-stakes figures drive viewer engagement.
    """
    full_text = " ".join(s["text"] for s in candidate_segments).lower()
    score = 8
    reasons = []

    # Contrast & Twist markers ("but", "however", "wait", "lekin", "magar", "par", "ruko")
    twist_matches = len(re.findall(r"\b(but|however|wait|suddenly|actually|instead|lekin|magar|par|ruko|achanak)\b", full_text))
    if twist_matches >= 2:
        score += 4
        reasons.append("dynamic conversational twist/contrast")

    # Numbers and monetary stakes (e.g. 10 lakh, 100%, 5 steps)
    if re.search(r"\b\d+[\w%]*|\b(crore|lakh|million|billion|hazaar)\b", full_text):
        score += 3
        reasons.append("concrete figures/stakes")

    # Viral curiosity keywords
    found_kws = [kw for kw in VIRAL_KEYWORDS if kw in full_text]
    if found_kws:
        score += min(3, len(found_kws))
        reasons.append(f"viral terms ({', '.join(found_kws[:2])})")

    score = min(15, max(5, score))
    desc = " | ".join(reasons) if reasons else "Consistent conversational tone"
    return score, desc

def evaluate_pacing_and_density(candidate_segments: list[dict[str, Any]], duration: float) -> tuple[int, str]:
    """
    Evaluates speech density and rhythm (0-15 points).
    Target: 130 to 180 words per minute for short-form retention.
    """
    if duration <= 0:
        return 6, "Invalid duration"

    total_words = sum(len(s["text"].split()) for s in candidate_segments)
    wpm = (total_words / duration) * 60.0

    if 130 <= wpm <= 180:
        score = 15
        desc = f"ideal viral pacing ({int(wpm)} WPM)"
    elif 110 <= wpm < 130:
        score = 12
        desc = f"measured storytelling ({int(wpm)} WPM)"
    elif 180 < wpm <= 220:
        score = 12
        desc = f"rapid high-energy delivery ({int(wpm)} WPM)"
    else:
        score = 8
        desc = f"pacing variance ({int(wpm)} WPM)"

    return score, desc

def evaluate_duration_sweet_spot(duration: float, min_target: float, max_target: float) -> tuple[int, str]:
    """
    Evaluates duration fitness for YouTube Shorts, Reels, and TikTok (0-15 points).
    Sweet spot: 28s to 48s for maximum completion rate and algorithm push.
    """
    if 28.0 <= duration <= 48.0:
        return 15, "Sweet-spot length for Shorts/Reels (28-48s)"
    elif min_target <= duration <= max_target:
        return 12, f"Good duration ({round(duration, 1)}s)"
    else:
        return 7, f"Length outside sweet spot ({round(duration, 1)}s)"

def generate_retention_curve(
    candidate_segments: list[dict[str, Any]],
    duration: float,
    hook_score: int,
    payoff_score: int,
    dialogue_score: int
) -> list[dict[str, Any]]:
    """
    Simulates Opus Clip-style second-by-second audience retention curve (0-100%).
    Accounts for opening 3-second hook capture, dialogue/twist engagement spikes,
    topic transition dips, and climax/payoff completion.
    """
    duration = max(10.0, float(duration))
    # Hook capture rate: 30-pt hook score translates to 78% -> 96% retention at 3s
    hook_capture = min(97.0, max(75.0, 78.0 + (hook_score / 30.0) * 19.0))
    final_retention = min(88.0, max(45.0, 48.0 + (payoff_score / 25.0) * 28.0 + (dialogue_score / 15.0) * 12.0))

    # Detect spike moments from segments
    twist_times = set()
    first_seg_start = candidate_segments[0].get("start", 0.0) if candidate_segments else 0.0
    for seg in candidate_segments:
        txt = seg.get("text", "").lower()
        seg_rel_time = round(seg.get("start", 0.0) - first_seg_start, 1)
        if re.search(r"\b(but|however|wait|suddenly|actually|secret|danger|money|million|crore|lekin|magar|ruko)\b", txt):
            twist_times.add(seg_rel_time)

    # Sample timestamps (every ~3-5s)
    step = 3.0 if duration <= 60.0 else (5.0 if duration <= 120.0 else 8.0)
    timestamps = [0.0]
    curr = 3.0
    while curr < duration - 2.0:
        timestamps.append(round(curr, 1))
        curr += step
    timestamps.append(round(duration, 1))

    points = []
    # Point 0: 100% start
    points.append({
        "timestamp": 0.0,
        "percentage": 100.0,
        "label": "Hook Start",
        "type": "hook"
    })

    for t in timestamps[1:]:
        progress = t / duration
        if t <= 3.5:
            # Rapid initial 3s drop
            val = 100.0 - (100.0 - hook_capture) * (t / 3.0)
            p_type = "hook"
            lbl = "Hook Capture" if t >= 2.5 else None
        else:
            # Linear decay from hook_capture to final_retention
            base_decay = hook_capture - (hook_capture - final_retention) * ((t - 3.0) / max(1.0, duration - 3.0))
            # Check for twist/spike
            has_spike = any(abs(t - tw) < 2.5 for tw in twist_times)
            if has_spike:
                val = min(98.0, base_decay + 4.5)
                p_type = "spike"
                lbl = "Engagement Peak"
            elif t >= duration - 3.0:
                val = max(35.0, final_retention + 2.0)
                p_type = "payoff"
                lbl = "Punchline / Climax"
            else:
                val = base_decay
                p_type = "normal"
                lbl = None

        points.append({
            "timestamp": round(t, 1),
            "percentage": round(min(100.0, max(25.0, val)), 1),
            "label": lbl,
            "type": p_type
        })

    return points

def calculate_viral_score(
    candidate_segments: list[dict[str, Any]],
    duration: float,
    min_target: float = 15.0,
    max_target: float = 60.0
) -> dict[str, Any]:
    """
    Computes total explainable viral potential score (0-100) and structured breakdown (Opus Clip style).
    Includes second-by-second retention curve simulation and actionable retention tips.
    """
    if not candidate_segments:
        return {
            "total_score": 50,
            "breakdown": {},
            "recommendation_reason": "Insufficient segment data",
            "retention_curve": [],
            "assessment": {}
        }

    hook_score, hook_desc = evaluate_deep_hook(candidate_segments[0]["text"])
    payoff_score, payoff_desc = evaluate_punchline_and_payoff(candidate_segments)
    pacing_score, pacing_desc = evaluate_pacing_and_density(candidate_segments, duration)
    dialogue_score, dialogue_desc = evaluate_dialogue_and_contrast(candidate_segments)
    duration_score, duration_desc = evaluate_duration_sweet_spot(duration, min_target, max_target)

    # Total score calculation (max 100)
    raw_total = hook_score + payoff_score + pacing_score + dialogue_score + duration_score
    total_score = min(99, max(42, raw_total))

    reasons = [hook_desc, payoff_desc, dialogue_desc, pacing_desc, duration_desc]
    recommendation_reason = " • ".join(r for r in reasons if r)

    # Opus Clip Retention Curve Generation
    retention_curve = generate_retention_curve(
        candidate_segments, duration, hook_score, payoff_score, dialogue_score
    )

    # Opus Clip Strengths and Actionable Tips
    strengths = []
    if hook_score >= 22:
        strengths.append("High-curiosity hook captures viewers in the first 3 seconds.")
    if payoff_score >= 20:
        strengths.append("Clean punchline and emotional resolution drives re-shares and loops.")
    if pacing_score >= 12:
        strengths.append("Optimal conversational cadence keeps speech crisp and dynamic.")
    if dialogue_score >= 11:
        strengths.append("Concrete figures, debate contrasts, and curiosity keywords boost watch time.")

    tips = []
    if hook_score < 20:
        tips.append("Add a bold text hook or opening punch-in zoom to stop the scroll.")
    if duration > 75.0:
        tips.append("Consider trimming pauses or speeding to 1.1x for maximum shorts completion rate.")
    tips.append("Enable Auto B-Roll cutaways during middle transitions to maintain attention.")

    grade = "A+" if total_score >= 90 else ("A" if total_score >= 80 else ("B" if total_score >= 70 else "C"))
    hook_retention_pct = round(min(98.0, 78.0 + (hook_score / 30.0) * 19.0), 1)
    avg_view_duration_pct = round(min(94.0, 58.0 + (total_score / 100.0) * 34.0), 1)

    # Operator Clipper 9-Dimension Viral Breakdown + Short On-Screen Reaction Text
    full_txt = " ".join(s.get("text", "") for s in candidate_segments).lower()
    has_laugh = any(w in full_txt for w in ("haha", "lol", "funny", "laugh", "bro", "pagal", "crazy"))
    has_surprise = any(w in full_txt for w in ("wait", "what", "shocking", "never", "secret", "kya", "sach"))
    nine_dimensions = {
        "hook": round((hook_score / 30) * 100),
        "emotion": min(99, round((payoff_score / 25) * 90 + (8 if has_surprise else 0))),
        "surprise": min(99, round(62 + (22 if has_surprise else 6) + (hook_score / 3))),
        "humor": min(99, round(58 + (28 if has_laugh else 8))),
        "clarity": round((pacing_score / 15) * 95),
        "payoff": round((payoff_score / 25) * 100),
        "talkability": round((dialogue_score / 15) * 96),
        "shareability": min(99, round(total_score * 0.96)),
        "rewatch": round((duration_score / 15) * 94),
    }
    reaction_text = "*LAUGHS*" if has_laugh else ("WAIT WHAT" if has_surprise else ("FACTS" if total_score >= 82 else "WATCH THIS"))

    return {
        "total_score": total_score,
        "grade": grade,
        "reaction_text": reaction_text,
        "breakdown": {
            "hook_strength": {"score": hook_score, "max": 30, "desc": hook_desc, "pct": round((hook_score / 30) * 100)},
            "punchline_and_payoff": {"score": payoff_score, "max": 25, "desc": payoff_desc, "pct": round((payoff_score / 25) * 100)},
            "pacing_and_density": {"score": pacing_score, "max": 15, "desc": pacing_desc, "pct": round((pacing_score / 15) * 100)},
            "dialogue_and_contrast": {"score": dialogue_score, "max": 15, "desc": dialogue_desc, "pct": round((dialogue_score / 15) * 100)},
            "platform_duration_fit": {"score": duration_score, "max": 15, "desc": duration_desc, "pct": round((duration_score / 15) * 100)},
            "nine_dimensions": nine_dimensions,
        },
        "retention_curve": retention_curve,
        "assessment": {
            "grade": grade,
            "hook_retention_pct": hook_retention_pct,
            "avg_view_duration_pct": avg_view_duration_pct,
            "virality_likelihood": "Extremely High (Top 5%)" if total_score >= 88 else ("High (Top 15%)" if total_score >= 75 else "Good (Top 30%)"),
            "strengths": strengths,
            "actionable_tips": tips,
            "platform_scores": {
                "youtube_shorts": min(99, total_score + 1),
                "instagram_reels": min(99, total_score),
                "tiktok": min(99, max(45, total_score - 2))
            }
        },
        "recommendation_reason": recommendation_reason
    }

def generate_smart_clip_title(hook_text: str, index: int = 1) -> str:
    """
    Generates a clean, attention-grabbing YouTube Shorts title from hook text,
    avoiding chopped sentences or hanging punctuation.
    """
    clean = clean_text(hook_text).strip(".,;:!? ")
    if not clean:
        return f"Viral Highlight {index}"

    # If it's a question, preserve it cleanly
    if "?" in hook_text:
        q_part = hook_text.split("?")[0].strip() + "?"
        words = q_part.split()
        if len(words) <= 10:
            return " ".join(words)

    words = clean.split()
    if len(words) <= 8:
        title = " ".join(words)
    else:
        title = " ".join(words[:8])

    # Strip any trailing punctuation
    title = title.rstrip(".,;:-—")
    return title.title()

def detect_clips(
    segments: list[dict[str, Any]],
    min_duration: float = 60.0,
    max_duration: float = 150.0,
    max_clips: int = 20
) -> list[dict[str, Any]]:
    """
    Deep Highlights Extraction Engine:
    1. Analyzes all segments for hook potential (curiosity gaps, questions, shock, controversy).
    2. Identifies high-potential Anchor Hook Points.
    3. Forward-scans to find punchline & sentence boundaries with maximum payoff.
    4. Enforces >= 60.0s (1 min) minimum duration per clip for viral depth and retention.
    5. Extracts up to 20 multiple high-retention clips across long-form video.
    6. Applies smart Non-Maximum Suppression (NMS) to eliminate excessive overlap.
    """
    if not segments:
        return []

    num_segs = len(segments)
    candidates = []
    
    total_vid_duration = segments[-1].get("end", 0.0) if segments else 0.0
    effective_min_duration = min_duration if total_vid_duration >= min_duration else max(5.0, total_vid_duration * 0.75)

    # Step 1: Pre-score hook energy for every segment
    hook_energies = []
    for s in segments:
        h_score, _ = evaluate_deep_hook(s["text"])
        hook_energies.append(h_score)

    # Step 2: Identify priority start indices
    candidate_start_indices = []
    for i in range(num_segs):
        first_txt = segments[i]["text"].strip()
        first_lower = first_txt.lower()
        is_filler = any(re.search(pat, first_lower) for pat in FILLER_STARTS)
        if not is_filler:
            candidate_start_indices.append(i)

    # Fallback to include more start points to support 10-20 clips
    if len(candidate_start_indices) < max_clips:
        candidate_start_indices = list(range(num_segs))

    # Step 3: Grow forward from each start segment to find natural boundary endings
    for i in candidate_start_indices:
        start_time = segments[i]["start"]
        current_segments = []

        for j in range(i, num_segs):
            seg = segments[j]
            current_segments.append(seg)
            duration = seg["end"] - start_time

            if duration > max_duration:
                break

            if duration >= effective_min_duration:
                # Boundary conditions:
                seg_text = seg["text"].strip()
                ends_with_terminal = seg_text.endswith((".", "!", "?", "।"))
                is_last_seg = (j == num_segs - 1)
                
                next_gap = 0.0
                if j + 1 < num_segs:
                    next_gap = segments[j+1]["start"] - seg["end"]

                # Natural closure: Terminal punctuation, acoustic pause, or end of video
                is_natural_closure = ends_with_terminal or (next_gap >= 0.4) or is_last_seg

                if is_natural_closure:
                    score_info = calculate_viral_score(
                        current_segments, duration, effective_min_duration, max_duration
                    )

                    hook_text = current_segments[0]["text"].strip()
                    if len(hook_text.split()) < 3 and len(current_segments) > 1:
                        hook_text = f"{hook_text} {current_segments[1]['text'].strip()}"

                    clip_title = generate_smart_clip_title(hook_text, len(candidates) + 1)

                    candidates.append({
                        "start_time": round(start_time, 2),
                        "end_time": round(seg["end"], 2),
                        "duration": round(duration, 2),
                        "title": clip_title,
                        "hook_text": hook_text,
                        "viral_score": score_info["total_score"],
                        "score_breakdown": score_info["breakdown"],
                        "reason": score_info["recommendation_reason"],
                        "segments": current_segments[:]
                    })

    # Sort candidates by viral score descending
    candidates.sort(key=lambda c: c["viral_score"], reverse=True)

    # Step 4: Overlap suppression (Non-Maximum Suppression)
    selected_clips = []
    for cand in candidates:
        if len(selected_clips) >= max_clips:
            break

        overlap = False
        for chosen in selected_clips:
            inter_start = max(cand["start_time"], chosen["start_time"])
            inter_end = min(cand["end_time"], chosen["end_time"])
            intersection = max(0.0, inter_end - inter_start)

            if intersection > 0:
                overlap_ratio = intersection / min(cand["duration"], chosen["duration"])
                if overlap_ratio > 0.45:  # Allow balanced spread for 10-20 clips
                    overlap = True
                    break

        if not overlap:
            selected_clips.append(cand)

    # Sort final selected clips chronologically for intuitive timeline review
    selected_clips.sort(key=lambda c: c["start_time"])
    for c in selected_clips:
        c["clip_type"] = "viral_hook"
    return selected_clips

def format_seconds_to_timestamp(seconds: float) -> str:
    """Formats seconds into M:SS or MM:SS format (e.g. 65 -> 1:05, 125 -> 2:05)."""
    mins = int(seconds // 60)
    secs = int(seconds % 60)
    return f"{mins}:{secs:02d}"

def slice_full_video_chunks(
    segments: list[dict[str, Any]],
    total_duration: float,
    target_chunk_seconds: float = 60.0,
    min_chunk_seconds: float = None,
    max_chunk_seconds: float = None,
) -> list[dict[str, Any]]:
    """
    Sequentially slices the ENTIRE video into consecutive custom-duration clips (Part 1, Part 2, Part 3...)
    covering 100% of video duration from 0:00 to the end based on creator's chosen target_chunk_seconds (e.g. 30s, 45s, 60s, 90s, 120s).
    Intelligently aligns chunk boundaries to natural speech pauses or sentence terminals (. ? ! ।)
    around the target mark so words and sentences are never cut off mid-thought.
    """
    if total_duration <= 0.0:
        return []

    target_sec = max(10.0, float(target_chunk_seconds))
    min_sec = min_chunk_seconds if min_chunk_seconds is not None else max(8.0, target_sec * 0.45)
    max_sec = max_chunk_seconds if max_chunk_seconds is not None else target_sec * 1.35

    # Single chunk case for short videos
    if total_duration <= max_sec:
        chunk_segs = [s for s in segments if s.get("start", 0) <= total_duration]
        hook_txt = chunk_segs[0]["text"].strip() if chunk_segs else "Full Video Part 1"
        score_info = calculate_viral_score(chunk_segs, total_duration) if chunk_segs else {"total_score": 80, "breakdown": {}, "recommendation_reason": "Full video short"}
        return [{
            "start_time": 0.0,
            "end_time": round(total_duration, 2),
            "duration": round(total_duration, 2),
            "title": f"Part 1 (0:00 - {format_seconds_to_timestamp(total_duration)})",
            "hook_text": hook_txt,
            "viral_score": score_info["total_score"],
            "score_breakdown": score_info["breakdown"],
            "reason": f"Complete video chapter (0:00 - {format_seconds_to_timestamp(total_duration)})",
            "clip_type": "sequential_60s",
            "segments": chunk_segs
        }]

    chunks: list[dict[str, Any]] = []
    current_start = 0.0
    part_number = 1
    num_segs = len(segments)

    while current_start < total_duration - (target_sec * 0.15):
        target_end = min(total_duration, current_start + target_sec)
        rem_after_target = total_duration - target_end

        # If remainder after this chunk is too tiny (< min_sec), absorb it into current chunk
        if rem_after_target < min_sec:
            best_end = round(total_duration, 2)
        else:
            # Find best natural sentence or pause closure near target_end
            window_min = max(current_start + min_sec, target_end - (target_sec * 0.22))
            window_max = min(total_duration, target_end + (target_sec * 0.22))

            candidate_segs = [
                s for s in segments
                if window_min <= s.get("end", 0.0) <= window_max
            ]

            if candidate_segs:
                # Rank candidates by natural ending punctuation and proximity to target_end
                def score_boundary(s: dict[str, Any]) -> float:
                    t = s.get("text", "").strip()
                    dist = abs(s.get("end", 0.0) - target_end)
                    bonus = 0.0
                    if t.endswith((".", "?", "!", "।")):
                        bonus += 15.0
                    elif t.endswith((",", ";", "—")):
                        bonus += 5.0
                    return bonus - dist

                best_seg = max(candidate_segs, key=score_boundary)
                best_end = round(best_seg["end"], 2)
            else:
                best_end = round(target_end, 2)

        chunk_duration = round(best_end - current_start, 2)
        if chunk_duration <= 0.5:
            break

        chunk_segs = [
            s for s in segments
            if s.get("end", 0.0) >= current_start and s.get("start", 0.0) <= best_end
        ]

        hook_txt = chunk_segs[0]["text"].strip() if chunk_segs else f"Part {part_number}"
        if len(hook_txt.split()) < 3 and len(chunk_segs) > 1:
            hook_txt = f"{hook_txt} {chunk_segs[1]['text'].strip()}"

        score_info = calculate_viral_score(chunk_segs, chunk_duration) if chunk_segs else {
            "total_score": 80,
            "breakdown": {"duration_fit": 20, "hook_strength": 18, "emotional_peaks": 18, "speech_density": 12, "punchline": 12},
            "recommendation_reason": f"Sequential ~{int(target_sec)}s video chapter"
        }

        start_str = format_seconds_to_timestamp(current_start)
        end_str = format_seconds_to_timestamp(best_end)
        title = f"Part {part_number} ({start_str} - {end_str})"

        chunks.append({
            "start_time": round(current_start, 2),
            "end_time": round(best_end, 2),
            "duration": chunk_duration,
            "title": title,
            "hook_text": hook_txt,
            "viral_score": score_info["total_score"],
            "score_breakdown": score_info["breakdown"],
            "reason": f"Sequential Series Part {part_number}: {start_str} to {end_str} ({chunk_duration}s)",
            "clip_type": "sequential_60s",
            "segments": chunk_segs
        })

        current_start = best_end
        part_number += 1

    return chunks

# Backward compatibility alias
detect_full_video_60s_chunks = slice_full_video_chunks

# Backward compatibility aliases for existing test suites
evaluate_hook = evaluate_deep_hook
evaluate_completeness = evaluate_punchline_and_payoff
evaluate_pacing = evaluate_pacing_and_density
evaluate_curiosity = evaluate_dialogue_and_contrast
evaluate_duration_fit = evaluate_duration_sweet_spot

