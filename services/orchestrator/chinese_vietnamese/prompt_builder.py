from typing import List, Tuple

def build_translation_prompt(style: str, glossary_matches: List[Tuple[str, str]]) -> str:
    """
    Builds a professional translation prompt instruction according to the requested genre style
    and injects mapped terminology context.
    """
    style_guidelines = {
        "xianxia": "Translate Chinese Xianxia (Tiên Hiệp) screenplay to Vietnamese. Use Sino-Vietnamese names, titles, sects, and martial arts vocabulary.",
        "wuxia": "Translate Chinese Wuxia (Võ Hiệp) to Vietnamese. Retain classic epic speech patterns, martial values, and swordplay names.",
        "modern": "Translate Chinese Modern Drama (Đô Thị) to Vietnamese. Use natural, conversational, current Vietnamese slangs and vocabularies.",
        "movie": "Translate Chinese Movie Screenplay to Vietnamese. Focus on concise dialogue flow and subtitling reading speed guidelines."
    }
    
    guideline = style_guidelines.get(style.lower(), "Translate Chinese to Vietnamese professionally.")
    
    prompt = (
        f"{guideline}\n"
        "Ensure accurate subtitle sync, proper pronouns based on speaker gender/roles, and respect terminology mappings.\n"
    )
    
    if glossary_matches:
        prompt += "\nUse the following fixed terminology mappings:\n"
        for src, tgt in glossary_matches:
            prompt += f"- '{src}' must be translated to '{tgt}'\n"
            
    return prompt
