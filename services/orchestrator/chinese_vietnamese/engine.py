import re
import time
import uuid
from typing import Dict, Any, List, Tuple
from .name_dict import ALL_NAMES
from .cultivation_dict import ALL_CULTIVATION
from .relationship_dict import RELATIONSHIPS
from .place_dict import PLACES

class UnifiedTranslationEngine:
    """
    Production-grade translation pipeline ZH->VI utilizing token protection,
    strict hierarchical ordering, and longest-match-first priority overrides.
    """
    def __init__(self, custom_glossary: Dict[str, Tuple[str, int]] = None):
        """
        custom_glossary: Dict containing {source_term: (target_term, priority)}
        """
        self.custom_glossary = custom_glossary or {}

    def translate(
        self,
        text: str,
        use_name: bool = True,
        use_cultivation: bool = True,
        use_relationship: bool = True,
        use_place: bool = True
    ) -> Dict[str, Any]:
        start_time = time.time()
        if not text:
            return {
                "originalText": "",
                "processedText": "",
                "replacements": [],
                "dictionarySources": [],
                "warnings": [],
                "processingTimeMs": 0.0
            }

        # 1. Compile active replacements list with metadata
        # Item format: (source_term, target_term, priority, dict_source_name)
        candidates: List[Tuple[str, str, int, str]] = []

        # A. Custom Glossary (Highest priority = 1000 + item priority)
        for src, (tgt, prio) in self.custom_glossary.items():
            candidates.append((src, tgt, 1000 + prio, "workspace_glossary"))

        # B. Name Dictionary (Priority = 500)
        if use_name:
            for src, tgt in ALL_NAMES.items():
                candidates.append((src, tgt, 500, "name_dictionary"))

        # C. Place Dictionary (Priority = 400)
        if use_place:
            for src, tgt in PLACES.items():
                candidates.append((src, tgt, 400, "place_dictionary"))

        # D. Cultivation Dictionary (Priority = 300)
        if use_cultivation:
            for src, tgt in ALL_CULTIVATION.items():
                candidates.append((src, tgt, 300, "cultivation_dictionary"))

        # E. Relationship Dictionary (Priority = 200)
        if use_relationship:
            for src, tgt in RELATIONSHIPS.items():
                candidates.append((src, tgt, 200, "relationship_dictionary"))

        # 2. Sort candidates based on:
        #   - Length of source string descending (longest match first)
        #   - Priority descending (high priority breaks tie)
        # To make it deterministic and avoid conflicts, we use python's stable sort
        candidates.sort(key=lambda x: (len(x[0]), x[2]), reverse=True)

        # 3. Token Protection Matching phase
        protected_replacements: Dict[str, Tuple[str, str, str]] = {} # token -> (source, target, source_dict)
        processed_text = text

        for src, tgt, prio, dict_name in candidates:
            # We look for matches of src in processed_text.
            # To avoid replacing inside already protected tokens (like __TOKEN_xyz__),
            # we perform character-level linear matching or search-replace that skips tokens.
            # Since tokens are alphanumeric with double underscores, we can find matches
            # that do not intersect with existing tokens.
            if src not in processed_text:
                continue

            # Find matches and replace them with a unique token
            # We match strictly and dynamically build tokens
            matches = list(re.finditer(re.escape(src), processed_text))
            if not matches:
                continue
                
            # Perform replacement in reverse order to preserve match indices
            for m in reversed(matches):
                start, end = m.start(), m.end()
                # Check if this match overlaps with an already placed token.
                # A token looks like __TOKEN_[a-f0-9]{8}__
                # If the match intersects with any existing token, we skip it.
                substring_to_replace = processed_text[start:end]
                if "__TOKEN_" in substring_to_replace:
                    continue
                    
                # To be absolutely sure we do not break a token in half,
                # check if there's a token border crossing our range.
                # A simple regex check on the surrounding context is safest.
                left_context = processed_text[:start]
                right_context = processed_text[end:]
                
                # If we are splitting inside an existing token, skip
                if (left_context.count("__TOKEN_") > left_context.count("__") and 
                    right_context.count("__") > right_context.count("__TOKEN_")):
                    continue

                token_id = f"__TOKEN_{uuid.uuid4().hex[:8].upper()}__"
                protected_replacements[token_id] = (src, tgt, dict_name)
                processed_text = processed_text[:start] + token_id + processed_text[end:]

        # 4. Resolve Protected Tokens phase
        # Sort replacements by token_id length or just iterate. Since tokens are unique and non-overlapping,
        # simple iteration or regex replacement is safe.
        final_replacements_history = []
        dict_sources_used = set()

        resolved_text = processed_text
        for token_id, (src, tgt, dict_name) in protected_replacements.items():
            resolved_text = resolved_text.replace(token_id, tgt)
            final_replacements_history.append({
                "source": src,
                "target": tgt,
                "dictionary": dict_name
            })
            dict_sources_used.add(dict_name)

        processing_time = round((time.time() - start_time) * 1000, 2)
        
        # Format warnings (e.g. if source text contains remaining Chinese characters)
        warnings = []
        if re.search(r"[\u4e00-\u9fff]", resolved_text):
            warnings.append("Translation contains untranslated Chinese characters.")

        return {
            "originalText": text,
            "processedText": resolved_text,
            "replacements": final_replacements_history,
            "dictionarySources": list(dict_sources_used),
            "warnings": warnings,
            "processingTimeMs": processing_time
        }
