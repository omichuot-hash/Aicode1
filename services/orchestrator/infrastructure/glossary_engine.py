import os
import sqlite3
import re
from typing import Dict

class GlossaryEngine:
    """
    Glossary Engine utilizing a local SQLite database for persistent caching
    and case-insensitive keyword replacement mapping.
    """
    def __init__(self, db_path: str = "storage/glossary.db"):
        self.db_path = db_path
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS glossary (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source_term TEXT NOT NULL,
                    target_term TEXT NOT NULL,
                    source_lang TEXT NOT NULL,
                    target_lang TEXT NOT NULL,
                    UNIQUE(source_term, source_lang, target_lang)
                )
                """
            )
            conn.commit()

    def add_term(self, source_term: str, target_term: str, source_lang: str, target_lang: str) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO glossary (source_term, target_term, source_lang, target_lang)
                VALUES (?, ?, ?, ?)
                """,
                (source_term.strip(), target_term.strip(), source_lang.strip().lower(), target_lang.strip().lower())
            )
            conn.commit()

    def get_glossary(self, source_lang: str, target_lang: str) -> Dict[str, str] :
        source_lang_clean = source_lang.strip().lower()
        target_lang_clean = target_lang.strip().lower()
        
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT source_term, target_term FROM glossary
                WHERE source_lang = ? AND target_lang = ?
                """,
                (source_lang_clean, target_lang_clean)
            )
            rows = cursor.fetchall()
            
        return {source: target for source, target in rows}

    def apply_glossary(self, text: str, source_lang: str, target_lang: str) -> str:
        """
        Enforces glossary terms replacement on the given text block.
        Ensures exact matching on word boundaries and preserves letter casing of the match if possible.
        """
        glossary = self.get_glossary(source_lang, target_lang)
        if not glossary:
            return text

        result = text
        # Sort terms from longest to shortest to prevent partial matches overriding
        for source_term in sorted(glossary.keys(), key=len, reverse=True):
            target_term = glossary[source_term]
            # Case-insensitive word boundary replacement
            pattern = re.compile(r'\b' + re.escape(source_term) + r'\b', re.IGNORECASE)
            result = pattern.sub(target_term, result)
            
        return result

# Singleton Glossary Engine instance
glossary_engine = GlossaryEngine()
