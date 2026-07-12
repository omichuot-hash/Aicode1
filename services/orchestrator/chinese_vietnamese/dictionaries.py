import re
from typing import List, Dict, Tuple
from .types import GlossaryTerm

def detect_names(text: str, name_dict: Dict[str, str]) -> List[Tuple[str, str]]:
    """
    Scans the text for known Chinese names and returns matched mappings: [(source, target), ...]
    """
    matches = []
    if not text or not name_dict:
        return matches
    for cn_name, vi_name in name_dict.items():
        if cn_name in text:
            matches.append((cn_name, vi_name))
    return matches

def apply_glossary(text: str, glossary: List[GlossaryTerm]) -> str:
    """
    Sorts glossary terms by priority descending and performs replacement matches in the text.
    """
    if not text or not glossary:
        return text
        
    # Sort glossary items by priority descending (higher number replaces first),
    # and then by key length descending (to prevent matching prefixes).
    sorted_glossary = sorted(
        glossary, 
        key=lambda item: (item.get("priority", 0), len(item["source_term"])), 
        reverse=True
    )
    
    result = text
    for item in sorted_glossary:
        src = item["source_term"]
        tgt = item["target_term"]
        if src in result:
            result = result.replace(src, tgt)
            
    return result
