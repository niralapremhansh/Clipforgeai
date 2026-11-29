"""
ClipForge AI - Intelligent Bidirectional Devanagari ⇄ Roman Hinglish Transliteration Engine
Provides 1-click script switching between Devanagari Hindi and Latin Hinglish (Clucap capability).
Preserves millisecond word timings, punctuation, and handles conversational creator vocabulary.
"""

import re
from typing import Optional, Tuple

# Devanagari Vowels & Matras
VOWELS = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
    "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
    "अं": "an", "अः": "ah"
}

MATRAS = {
    "ा": "a", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo",
    "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
    "ं": "n", "ः": "h", "ँ": "n", "्": ""
}

# Devanagari Consonants
CONSONANTS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
    "ष": "sh", "स": "s", "ह": "h", "क्ष": "ksh", "त्र": "tr", "ज्ञ": "gy"
}

# Common Hindi Vocabulary Overrides for natural, conversational Hinglish
VOCAB_DEV_TO_HING = {
    "यह": "yeh", "ये": "ye", "वह": "woh", "वो": "wo", "है": "hai", "हैं": "hain", "हो": "ho",
    "हूं": "hoon", "था": "tha", "थी": "thi", "थे": "the",
    "क्या": "kya", "क्यों": "kyun", "कैसे": "kaise", "कब": "kab",
    "कहाँ": "kahan", "कहा": "kaha", "कौन": "kaun", "किसने": "kisne",
    "सीक्रेट": "secret", "गलती": "galti", "सफलता": "safalta",
    "वीडियो": "video", "वायरल": "viral", "चैनल": "channel", "सब्सक्राइब": "subscribe",
    "पैसा": "paisa", "पैसे": "paise", "तरीका": "tareeka", "नियम": "niyam",
    "करना": "karna", "करो": "karo", "करेंगे": "karenge", "करते": "karte", "करता": "karta", "करती": "karti",
    "सकते": "sakte", "सकता": "sakta", "सकती": "sakti",
    "नहीं": "nahi", "लेकिन": "lekin", "अगर": "agar", "और": "aur", "भी": "bhi",
    "आप": "aap", "हम": "hum", "तुम": "tum", "मुझे": "mujhe",
    "मेरा": "mera", "मेरी": "meri", "मेरे": "mere", "आपका": "aapka", "आपकी": "aapki", "आपके": "aapke",
    "नमस्ते": "namaste", "दोस्तों": "dosto", "दोस्त": "dost", "आज": "aaj", "बात": "baat",
    "बहुत": "bahut", "होगा": "hoga", "होगी": "hogi", "होंगे": "honge",
    "स्टार्टअप": "startup", "स्टार्टअप्स": "startups", "लाइक": "like", "शेयर": "share"
}

# Inverted mapping for Hinglish -> Devanagari
VOCAB_HING_TO_DEV = {v.lower(): k for k, v in VOCAB_DEV_TO_HING.items()}
VOCAB_HING_TO_DEV.update({
    "ye": "ये", "wo": "वो", "main": "मैं", "mein": "में", "aur": "और", "bhi": "भी",
    "toh": "तो", "to": "तो", "kuch": "कुछ", "bohot": "बहुत", "zyada": "ज़्यादा",
    "achha": "अच्छा", "achhi": "अच्छी", "achhe": "अच्छे", "thee": "थी", "nahin": "नहीं",
    "shuru": "शुरू", "khatam": "खत्म", "badhiya": "बढ़िया", "laajawab": "लाजवाब",
    "startups": "स्टार्टअप्स", "startup": "स्टार्टअप", "views": "व्यूज़", "followers": "फॉलोअर्स",
    "reach": "रीच", "audience": "ऑडियंस", "growth": "ग्रोथ", "hacks": "हैक्स"
})

# Phonetic consonants in descending length for greedy matching
PHONETIC_CONSONANTS = [
    ("chh", "छ"), ("ksh", "क्ष"), ("gy", "ज्ञ"), ("tr", "त्र"),
    ("kh", "ख"), ("gh", "घ"), ("ch", "च"), ("jh", "झ"),
    ("th", "थ"), ("dh", "ध"), ("ph", "फ"), ("bh", "भ"),
    ("sh", "श"), ("ng", "ङ"), ("ny", "ञ"),
    ("k", "क"), ("g", "ग"), ("j", "ज"), ("t", "त"), ("d", "द"),
    ("n", "न"), ("p", "प"), ("f", "फ"), ("b", "ब"), ("m", "म"),
    ("y", "य"), ("r", "र"), ("l", "ल"), ("v", "व"), ("w", "व"),
    ("s", "स"), ("h", "ह"), ("z", "ज़")
]

# Phonetic vowels & matras
PHONETIC_VOWELS = [
    ("aa", "आ", "ा"), ("ee", "ई", "ी"), ("oo", "ऊ", "ू"), ("ai", "ऐ", "ै"), ("au", "औ", "ौ"),
    ("a", "अ", ""), ("i", "इ", "ि"), ("u", "उ", "ु"), ("e", "ए", "े"), ("o", "ओ", "ो")
]

def is_devanagari(text: str) -> bool:
    """Returns True if the text primarily contains Devanagari Unicode characters."""
    dev_count = len(re.findall(r"[\u0900-\u097F]", text))
    lat_count = len(re.findall(r"[A-Za-z]", text))
    return dev_count >= lat_count and dev_count > 0

def devanagari_to_hinglish(text: str) -> str:
    """Converts native Devanagari text into natural, readable Roman Hinglish."""
    if not text:
        return ""

    words = text.split()
    converted_words = []

    for w in words:
        clean_punct = re.sub(r"[^\u0900-\u097F]", "", w)
        if clean_punct in VOCAB_DEV_TO_HING:
            replacement = VOCAB_DEV_TO_HING[clean_punct]
            w_res = w.replace(clean_punct, replacement)
            converted_words.append(w_res)
            continue

        res = []
        i = 0
        n = len(w)
        while i < n:
            ch = w[i]

            # Direct anusvara / chandrabindu / visarga
            if ch in ("ं", "ँ"):
                res.append("n")
                i += 1
                continue
            elif ch == "ः":
                res.append("h")
                i += 1
                continue
            elif ch == "्":
                # Halant
                i += 1
                continue

            if ch in VOWELS:
                res.append(VOWELS[ch])
            elif ch in CONSONANTS:
                base = CONSONANTS[ch]
                # Check next character for matra, halant, or anusvara
                if i + 1 < n:
                    nxt = w[i + 1]
                    if nxt in MATRAS:
                        res.append(base + MATRAS[nxt])
                        i += 1  # Skip matra
                        # Check if matra is followed by anusvara (e.g. तों -> ton)
                        if i + 1 < n and w[i + 1] in ("ं", "ँ"):
                            res.append("n")
                            i += 1
                    elif nxt == "्":  # Virama (half consonant)
                        res.append(base)
                        i += 1  # Skip virama
                    elif nxt in ("ं", "ँ"):
                        res.append(base + "an")
                        i += 1
                    else:
                        # Inherent 'a' sound unless at end of word
                        if i + 1 == n - 1 and w[i + 1] in CONSONANTS:
                            res.append(base + "a")
                        elif i == n - 1:
                            res.append(base)
                        else:
                            res.append(base + "a")
                else:
                    res.append(base)
            else:
                res.append(ch)
            i += 1

        converted_words.append("".join(res))

    return " ".join(converted_words)

def hinglish_to_devanagari(text: str) -> str:
    """Converts Roman Hinglish phonetics into proper Devanagari Hindi script."""
    if not text:
        return ""

    words = text.split()
    converted_words = []

    for w in words:
        # Strip leading/trailing punctuation for vocab lookup
        match = re.match(r"^([^\w]*)([\w]+)([^\w]*)$", w)
        if match:
            prefix, core, suffix = match.groups()
            core_lower = core.lower()
            if core_lower in VOCAB_HING_TO_DEV:
                converted_words.append(prefix + VOCAB_HING_TO_DEV[core_lower] + suffix)
                continue
        else:
            prefix, core, suffix = "", w, ""
            core_lower = core.lower()
            if core_lower in VOCAB_HING_TO_DEV:
                converted_words.append(VOCAB_HING_TO_DEV[core_lower])
                continue

        # Rule-based phonetic transliteration for unmapped words
        res = []
        i = 0
        w_lower = core_lower
        n = len(w_lower)

        while i < n:
            # Check initial vowel
            if i == 0 or (len(res) > 0 and any(res[-1] == v[1] for v in PHONETIC_VOWELS)):
                vowel_matched = False
                for v_str, v_full, _ in PHONETIC_VOWELS:
                    if w_lower.startswith(v_str, i):
                        res.append(v_full)
                        i += len(v_str)
                        vowel_matched = True
                        break
                if vowel_matched:
                    continue

            # Check consonant
            consonant_matched = False
            for c_str, c_char in PHONETIC_CONSONANTS:
                if w_lower.startswith(c_str, i):
                    i += len(c_str)
                    consonant_matched = True

                    # Check following vowel for matra
                    matra_matched = False
                    for v_str, _, m_char in PHONETIC_VOWELS:
                        if w_lower.startswith(v_str, i):
                            res.append(c_char + m_char)
                            i += len(v_str)
                            matra_matched = True
                            break

                    if not matra_matched:
                        if i < n:
                            res.append(c_char + "्")
                        else:
                            res.append(c_char)
                    break

            if not consonant_matched:
                # Vowel alone
                vowel_matched = False
                for v_str, v_full, _ in PHONETIC_VOWELS:
                    if w_lower.startswith(v_str, i):
                        res.append(v_full)
                        i += len(v_str)
                        vowel_matched = True
                        break
                if not vowel_matched:
                    res.append(w_lower[i])
                    i += 1

        converted_words.append(prefix + "".join(res) + suffix)

    return " ".join(converted_words)

def toggle_script(text: str, target_script: Optional[str] = None) -> Tuple[str, str]:
    """
    Intelligently toggles text between Devanagari and Hinglish.
    If target_script is specified ('devanagari' or 'hinglish'), forces that script.
    Otherwise, automatically detects current script and flips it.
    Returns: (converted_text, new_script_name)
    """
    if not text:
        return "", target_script or "hinglish"

    # If text contains Urdu script, first convert to Devanagari
    if has_urdu(text):
        text = urdu_to_devanagari(text)

    has_dev = is_devanagari(text)

    if target_script == "hinglish" or (target_script is None and has_dev):
        return devanagari_to_hinglish(text), "hinglish"
    else:
        return hinglish_to_devanagari(text), "devanagari"

# =========================================================================
# Urdu (Perso-Arabic) to Hindi (Devanagari) Engine
# Eliminates Urdu script drift and hallucination in Whisper transcriptions
# =========================================================================

# Urdu aspirated compound consonants with do-chashmi he
URDU_COMPOUNDS = {
    "بھ": "भ", "پھ": "फ", "تھ": "थ", "ٹھ": "ठ",
    "جھ": "झ", "چھ": "छ", "دھ": "ध", "ڈھ": "ढ",
    "کھ": "ख", "گھ": "घ", "ڑھ": "ढ़"
}

# Single Urdu character mapping to Devanagari
URDU_CHAR_MAP = {
    "ا": "ा", "آ": "आ", "ب": "ब", "پ": "प", "ت": "त", "ٹ": "ट",
    "ث": "स", "ج": "ज", "च": "च", "ح": "ह", "خ": "ख़", "د": "द",
    "ڈ": "ड", "ذ": "ज़", "ر": "र", "ڑ": "ड़", "ز": "ज़", "ژ": "ज़",
    "س": "स", "ش": "श", "ص": "स", "ض": "ज़", "ط": "त", "ظ": "ज़",
    "ع": "अ", "غ": "ग़", "ف": "फ़", "ق": "क़", "ک": "क", "گ": "ग",
    "ل": "ल", "م": "म", "ن": "न", "ں": "ँ", "و": "ो", "ہ": "ह",
    "ھ": "ह", "ء": "", "ی": "ी", "ے": "े", "ۂ": "ह", "ۃ": "त",
    "ي": "ी", "ك": "क", "ى": "ी",
    "ؤ": "ओ", "ئ": "ई", "۔": "।", "؟": "?", "،": ",", "؛": ";",
    "ُ": "ु", "َ": "", "ِ": "ि", "ً": "ं", "ّ": ""
}

# High-frequency Hindustani vocabulary map from Urdu orthography to standard Devanagari
URDU_VOCAB_MAP = {
    "ایک": "एक", "دو": "दो", "تین": "तीन", "چار": "चार", "پانچ": "पाँच",
    "چھ": "छह", "سات": "सात", "آٹھ": "आठ", "نو": "नौ", "دس": "दस",
    "اور": "और", "یہ": "यह", "وہ": "वह", "ہے": "है", "ہیں": "हैं",
    "تھا": "था", "تھی": "थी", "تھے": "थे", "ہو": "हो", "ہوں": "हूँ",
    "گا": "गा", "گی": "गी", "گے": "गे", "کا": "का", "کی": "की",
    "کے": "के", "کو": "को", "سے": "से", "میں": "में", "پر": "पर",
    "تک": "तक", "نہیں": "नहीं", "نا": "ना", "نہ": "ना", "مت": "मत",
    "کیا": "क्या", "کیوں": "क्यों", "کب": "कब", "کہاں": "कहाँ", "کیسے": "कैसे",
    "کون": "कौन", "کتنا": "कितना", "کتنے": "कितने", "کتنی": "कितनी",
    "آپ": "आप", "ہم": "हम", "تم": "तुम", "میرا": "मेरा", "میری": "मेरी",
    "میرے": "मेरे", "ہمارا": "हमारा", "ہمارے": "हमारे", "تمہارا": "तुम्हारा",
    "تمہارے": "तुम्हारे", "آپکا": "आपका", "آپکے": "आपके", "آپکی": "आपकी",
    "لوگ": "लोग", "لوگوں": "लोगों", "دوست": "दोस्त", "دوستو": "दोस्तों", "دوستوں": "दोस्तों",
    "بھائی": "भाई", "بہن": "बहन", "بات": "बात", "باتیں": "बातें", "کام": "काम",
    "چیز": "चीज़", "چیزیں": "चीज़ें", "چیزے": "चीज़ें", "وقت": "वक्त", "ٹائم": "टाइम",
    "دن": "दिन", "سال": "साल", "آج": "आज", "کل": "कल", "ابھی": "अभी",
    "پہلے": "पहले", "بعد": "बाद", "بہت": "बहुत", "زیادہ": "ज़्यादा", "کم": "कम",
    "اچھا": "अच्छा", "اچھے": "अच्छे", "اچھی": "अच्छी", "صحیح": "सही", "صی": "सही",
    "غلط": "गलत", "سچ": "सच", "دیکھ": "देख", "دیکھو": "देखो", "دیکھا": "देखा",
    "دیکھ رہے": "देख रहे", "دیکھڑیو": "देख रहे हो", "دیکھڑے": "देख रहे",
    "دکھ رہا": "दिख रहा", "دکریا": "दिख रहा", "دکریاں": "दिख रहे हैं",
    "سن": "सुन", "سنو": "सुनो", "بول": "बोल", "بولو": "बोलो", "کہہ": "कह", "کہا": "कहा",
    "کر": "कर", "کرو": "करो", "کرتے": "करते", "کرتی": "करती", "کرتا": "करता",
    "کر رہے": "कर रहे", "رہا": "रहा", "رہے": "रहे", "رہی": "रही",
    "جا": "जा", "جاؤ": "जाओ", "گیا": "गया", "گئے": "गए", "گئی": "गई",
    "آ": "आ", "آؤ": "आओ", "آیا": "आया", "آئے": "आए", "آئی": "आई",
    "دے": "दे", "دو": "दो", "دیا": "दिया", "سمجھ": "समझ", "پتا": "पता",
    "شاید": "शायद", "ضرور": "ज़रूर", "بالکل": "बिल्कुल",
    "ویڈیو": "वीडियो", "بیڈیو": "वीडियो", "آڈیو": "ऑडियो",
    "چیٹ": "चैट", "چات": "चैट", "پلیز": "प्लीज़", "شکریہ": "शुक्रिया",
    "ہاں": "हाँ", "جی": "जी", "یار": "यार", "بچہ": "बच्चा",
    "خود": "खुद", "حساب": "हिसाब", "ساب": "हिसाब", "جو": "जो",
    "انٹرس": "इंटरेस्ट", "تجھ": "तुझ", "مجھ": "मुझ", "اس": "इस", "ان": "इन"
}

def has_urdu(text: str) -> bool:
    """Checks whether the text contains characters from Arabic/Urdu Unicode blocks."""
    if not text:
        return False
    return any(
        "\u0600" <= c <= "\u06FF" or  # Arabic/Urdu
        "\u0750" <= c <= "\u077F" or  # Arabic Supplement
        "\u08A0" <= c <= "\u08FF" or  # Arabic Extended-A
        "\uFB50" <= c <= "\uFDFF" or  # Arabic Presentation Forms-A
        "\uFE70" <= c <= "\uFEFF"     # Arabic Presentation Forms-B
        for c in text
    )

def urdu_word_to_devanagari(word: str) -> str:
    """Transliterates a single Urdu word to Devanagari Hindi."""
    clean = word.strip(".,!?:;\"'()[]{}«»—–")
    if not clean:
        return word

    # Keep leading/trailing punctuation
    prefix_len = len(word) - len(word.lstrip(".,!?:;\"'()[]{}«»—–"))
    suffix_len = len(word) - len(word.rstrip(".,!?:;\"'()[]{}«»—–"))
    prefix = word[:prefix_len] if prefix_len else ""
    suffix = word[len(word) - suffix_len:] if suffix_len else ""

    # Check direct dictionary lookup first
    if clean in URDU_VOCAB_MAP:
        return prefix + URDU_VOCAB_MAP[clean] + suffix

    # Replace aspirated compounds (do-chashmi he)
    res = clean
    for k, v in URDU_COMPOUNDS.items():
        res = res.replace(k, v)

    # Phonetic character transliteration
    chars = []
    n = len(res)
    for i, c in enumerate(res):
        if c in URDU_CHAR_MAP:
            if c == "ا" and i == 0:
                chars.append("अ")
            elif c == "و" and i == 0:
                chars.append("व")
            elif c == "ی" and i == 0:
                chars.append("य")
            elif c == "ا" and i > 0:
                # If preceded by a consonant, use matra 'ा'
                chars.append("ा")
            else:
                chars.append(URDU_CHAR_MAP[c])
        else:
            chars.append(c)

    return prefix + "".join(chars) + suffix

def urdu_to_devanagari(text: str) -> str:
    """
    Translates text containing Arabic/Urdu script into clean Devanagari Hindi.
    Leaves existing Devanagari and Latin English words completely untouched.
    """
    if not has_urdu(text):
        return text

    # First replace direct punctuation and diacritics
    cleaned_input = text.replace("۔", "।").replace("؟", "?").replace("،", ",")
    tokens = cleaned_input.split()
    converted = []
    for token in tokens:
        if has_urdu(token):
            converted.append(urdu_word_to_devanagari(token))
        else:
            converted.append(token)
    return " ".join(converted)

def collapse_stutter_loops(text: str) -> str:
    """
    Collapses hallucinated stutter repetitions generated by Whisper during pauses or silence.
    E.g. 'हेल्लो, हेल्लो, हेल्लो... x100' -> 'हेल्लो, हेल्लो'
    E.g. 'नहीं नहीं नहीं नहीं... x50' -> 'नहीं नहीं'
    Retains natural 2-word emphasis ('रुको रुको', 'जल्दी जल्दी') while capping runs >= 3 at 2.
    """
    if not text:
        return ""

    words = text.split()
    if not words:
        return ""

    collapsed: list[str] = []
    curr_word = None
    curr_count = 0

    for w in words:
        norm = w.strip(".,!?:;\"'()[]{}—–|।")
        if norm and norm.lower() == (curr_word or "").lower():
            curr_count += 1
            if curr_count <= 2:
                collapsed.append(w)
        else:
            curr_word = norm if norm else None
            curr_count = 1
            collapsed.append(w)

    return " ".join(collapsed).strip()

def sanitize_hindi_text(text: str) -> str:
    """
    Master sanitizer for Hindi speech transcripts:
      1. Converts any Urdu script (Perso-Arabic) to clean Devanagari Hindi.
      2. Collapses stutter repetition loops.
      3. Strips orphan punctuation and trailing noise.
    """
    if not text:
        return ""

    out = text
    # 1. Convert Urdu script to Devanagari
    if has_urdu(out):
        out = urdu_to_devanagari(out)

    # 2. Collapse repetitive stutter loops
    out = collapse_stutter_loops(out)

    # 3. Clean trailing dots or orphan punctuation
    out = re.sub(r"^\s*[\.\,\;\:]+\s*$", "", out)
    return out.strip()
