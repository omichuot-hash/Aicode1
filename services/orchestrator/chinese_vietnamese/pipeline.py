import re
from typing import Dict, Any, List, Tuple
from .name_dict import ALL_NAMES
from .cultivation_dict import ALL_CULTIVATION
from .relationship_dict import RELATIONSHIPS
from .place_dict import PLACES

class ChineseVietnamesePipeline:
    """
    Stateful translation pipeline ZH->VI.
    Handles text normalization, entity extraction, context-aware placeholder replacement,
    post-translation restoration, and output quality validation.
    """
    
    @staticmethod
    def normalize_text(text: str) -> str:
        """Normalize fullwidth spaces and clean text blocks."""
        if not text:
            return ""
        # Convert fullwidth spaces (Chinese \u3000) to standard space
        normalized = text.replace("\u3000", " ")
        # Strip trailing whitespaces but preserve internal formatting
        return normalized.strip()

    def protect(
        self,
        text: str,
        custom_glossary: Dict[str, Tuple[str, int]] = None,
        use_name: bool = True,
        use_cultivation: bool = True,
        use_relationship: bool = True,
        use_place: bool = True
    ) -> Tuple[str, Dict[str, str], Dict[str, str]]:
        """
        Detects entities and replaces them with semantic placeholders like [NAME_0].
        Returns (protected_text, protection_map, entity_types).
        """
        normalized_text = self.normalize_text(text)
        if not normalized_text:
            return "", {}, {}

        custom_glossary = custom_glossary or {}
        candidates: List[Tuple[str, str, int, str]] = []

        # A. Custom Glossary (Priority = 1000 + item priority)
        for src, (tgt, prio) in custom_glossary.items():
            candidates.append((src, tgt, 1000 + prio, "GLOSSARY"))

        # B. Name Dictionary (Priority = 500)
        if use_name:
            for src, tgt in ALL_NAMES.items():
                candidates.append((src, tgt, 500, "NAME"))

        # C. Place Dictionary (Priority = 400)
        if use_place:
            for src, tgt in PLACES.items():
                candidates.append((src, tgt, 400, "PLACE"))

        # D. Cultivation Dictionary (Priority = 300)
        if use_cultivation:
            for src, tgt in ALL_CULTIVATION.items():
                candidates.append((src, tgt, 300, "CULTIVATION"))

        # E. Relationship Dictionary (Priority = 200)
        if use_relationship:
            for src, tgt in RELATIONSHIPS.items():
                candidates.append((src, tgt, 200, "RELATION"))

        # Sort: Longest-match-first, then Priority descending
        candidates.sort(key=lambda x: (len(x[0]), x[2]), reverse=True)

        protection_map: Dict[str, str] = {}
        entity_types: Dict[str, str] = {}
        protected_text = normalized_text

        # Track indices of replaced items to map semantic types
        counts: Dict[str, int] = {
            "GLOSSARY": 0, "NAME": 0, "PLACE": 0, "CULTIVATION": 0, "RELATION": 0
        }

        # Build list of active replacements to prevent double matching
        active_replacements = []

        for src, tgt, prio, entity_type in candidates:
            if src not in protected_text:
                continue

            # Check if this term overlaps with existing placeholders
            # A placeholder is bracketed like [NAME_0]
            matches = list(re.finditer(re.escape(src), protected_text))
            if not matches:
                continue

            # Work in reverse to keep index alignment
            for m in reversed(matches):
                start, end = m.start(), m.end()
                substring = protected_text[start:end]
                # If matched inside an existing bracket, skip
                if "[" in substring or "]" in substring:
                    continue

                left_context = protected_text[:start]
                right_context = protected_text[end:]

                # Prevent breaking inside an existing placeholder token
                if (left_context.count("[") > left_context.count("]") and 
                    right_context.count("]") > right_context.count("[")):
                    continue

                # Generate contextual placeholder
                idx = counts[entity_type]
                placeholder = f"[{entity_type}_{idx}]"
                counts[entity_type] += 1

                protection_map[placeholder] = tgt
                entity_types[placeholder] = entity_type
                protected_text = protected_text[:start] + placeholder + protected_text[end:]

        return protected_text, protection_map, entity_types

    def restore(self, translated_text: str, protection_map: Dict[str, str]) -> Tuple[str, List[str]]:
        """
        Replaces placeholders back with Vietnamese targets.
        Performs fuzzy repair for corrupted tokens (e.g. missing brackets or extra spaces).
        """
        if not translated_text:
            return "", []

        warnings = []
        final_text = translated_text

        # 1. Fuzzy Repair & Exact replacements
        for placeholder, vietnamese in protection_map.items():
            # Build fuzzy regex patterns
            # Allows optional spaces inside brackets: \[ \s* TYPE_N \s* \]
            inner_name = placeholder.strip("[]")
            pattern_str = r"\[\s*" + re.escape(inner_name) + r"\s*\]"
            
            match_obj = re.search(pattern_str, final_text, re.IGNORECASE)
            if match_obj:
                matched_str = match_obj.group(0)
                if matched_str != placeholder:
                    warnings.append(f"Fuzzy repaired damaged placeholder token '{placeholder}'.")
                final_text = re.sub(pattern_str, vietnamese, final_text, flags=re.IGNORECASE)
            else:
                # Extreme fuzzy: if LLM forgot one bracket e.g. "NAME_0]" or "[NAME_0"
                # Search for it and replace while raising a warning
                loose_pattern_str = r"\[?\s*" + re.escape(inner_name) + r"\s*\]?"
                loose_matches = list(re.finditer(loose_pattern_str, final_text, re.IGNORECASE))
                if loose_matches:
                    final_text = re.sub(loose_pattern_str, vietnamese, final_text, flags=re.IGNORECASE)
                    warnings.append(f"Fuzzy repaired damaged placeholder token '{placeholder}'.")
                else:
                    warnings.append(f"Placeholder token '{placeholder}' was lost during AI translation.")

        # 2. Final verification check for remaining untranslated chinese characters
        if re.search(r"[\u4e00-\u9fff]", final_text):
            warnings.append("Output contains remaining untranslated Chinese characters.")

        # 3. Check if any stray placeholders still exist
        stray_tokens = re.findall(r"\[[A-Z]+_\d+\]", final_text)
        if stray_tokens:
            warnings.append(f"Detected stray unresolved placeholders in translation: {stray_tokens}")

        return final_text, warnings
