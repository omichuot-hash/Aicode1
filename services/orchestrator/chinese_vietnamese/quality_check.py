import re

def validate_vietnamese_output(text: str) -> bool:
    """
    Checks if the translated string is valid.
    Flags untranslated Chinese characters (ranges \u4e00-\u9fff).
    """
    if not text:
        return False
        
    # Check for Chinese characters
    has_chinese = re.search(r"[\u4e00-\u9fff]", text)
    if has_chinese:
        return False
        
    return True
