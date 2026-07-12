import re

def preprocess_chinese_text(text: str) -> str:
    """
    Cleans Chinese source text, normalizes full-width punctuation to standard format, 
    and trims stray whitespaces.
    """
    if not text:
        return ""
    # Normalize full-width spaces
    text = text.replace("\u3000", " ")
    # Trim leading/trailing spaces
    text = text.strip()
    return text
