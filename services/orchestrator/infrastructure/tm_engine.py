import os
import sqlite3
import difflib
from typing import Optional, Tuple

class TranslationMemoryEngine:
    """
    Translation Memory Engine utilizing a local SQLite database for persistent caching
    and difflib for fuzzy matching.
    """
    def __init__(self, db_path: str = "storage/translation_memory.db"):
        self.db_path = db_path
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS translation_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source_text TEXT NOT NULL,
                    target_text TEXT NOT NULL,
                    source_lang TEXT NOT NULL,
                    target_lang TEXT NOT NULL,
                    UNIQUE(source_text, source_lang, target_lang)
                )
                """
            )
            conn.commit()

    def add_translation(self, source_text: str, target_text: str, source_lang: str, target_lang: str) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO translation_memory (source_text, target_text, source_lang, target_lang)
                VALUES (?, ?, ?, ?)
                """,
                (source_text.strip(), target_text.strip(), source_lang.strip().lower(), target_lang.strip().lower())
            )
            conn.commit()

    def match_translation(self, source_text: str, source_lang: str, target_lang: str, min_similarity: float = 0.8) -> Tuple[Optional[str], float]:
        """
        Fuzzy match translation in Translation Memory.
        Returns the best matched target text and similarity score.
        """
        source_text_clean = source_text.strip()
        source_lang_clean = source_lang.strip().lower()
        target_lang_clean = target_lang.strip().lower()

        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT source_text, target_text FROM translation_memory
                WHERE source_lang = ? AND target_lang = ?
                """,
                (source_lang_clean, target_lang_clean)
            )
            rows = cursor.fetchall()

        best_match = None
        best_score = 0.0

        for db_source, db_target in rows:
            # Quick exact check
            if db_source == source_text_clean:
                return db_target, 1.0
            
            # Fuzzy match ratio check
            score = difflib.SequenceMatcher(None, source_text_clean, db_source).ratio()
            if score > best_score:
                best_score = score
                best_match = db_target

        if best_score >= min_similarity:
            return best_match, round(best_score, 2)

        return None, 0.0

# Singleton Translation Memory Engine instance
tm_engine = TranslationMemoryEngine()
