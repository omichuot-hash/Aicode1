import uuid
from typing import Tuple, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator import models

class TranslationMemoryEngine:
    """
    Translation Memory (TM) fuzzy lookup engine.
    Computes Levenshtein edit distance ratios between incoming strings and the TM database.
    """
    
    @staticmethod
    def levenshtein_ratio(s1: str, s2: str) -> float:
        """Calculate the Levenshtein similarity ratio between s1 and s2."""
        if not s1 or not s2:
            return 0.0
            
        rows = len(s1) + 1
        cols = len(s2) + 1
        distance = [[0 for _ in range(cols)] for _ in range(rows)]

        for i in range(1, rows):
            distance[i][0] = i
        for k in range(1, cols):
            distance[0][k] = k

        for col in range(1, cols):
            for row in range(1, rows):
                if s1[row-1] == s2[col-1]:
                    cost = 0
                else:
                    cost = 1
                distance[row][col] = min(
                    distance[row-1][col] + 1,      # Deletion
                    distance[row][col-1] + 1,      # Insertion
                    distance[row-1][col-1] + cost  # Substitution
                )

        max_len = max(len(s1), len(s2))
        return 1.0 - (distance[rows-1][cols-1] / max_len)

    async def find_match(
        self,
        source_text: str,
        workspace_id: uuid.UUID,
        db: AsyncSession,
        threshold: float = 0.85
    ) -> Tuple[Optional[str], float]:
        """
        Scans all TM entries for this workspace and returns the best match
        if its similarity ratio is above the threshold.
        """
        if not source_text:
            return None, 0.0

        # Query all memory entries for this workspace
        result = await db.execute(
            select(models.TranslationMemoryEntry)
            .where(models.TranslationMemoryEntry.workspace_id == workspace_id)
        )
        entries = result.scalars().all()

        best_match = None
        highest_score = 0.0

        for e in entries:
            score = self.levenshtein_ratio(source_text, e.source_text)
            if score > highest_score:
                highest_score = score
                best_match = e.target_text

        if highest_score >= threshold:
            return best_match, highest_score

        return None, highest_score

    async def add_entry(
        self,
        source_text: str,
        target_text: str,
        workspace_id: uuid.UUID,
        db: AsyncSession
    ) -> None:
        """Saves a newly validated translation pair to the TM database."""
        if not source_text or not target_text:
            return

        # Check if exact source already exists in TM
        dup_res = await db.execute(
            select(models.TranslationMemoryEntry)
            .where(
                models.TranslationMemoryEntry.workspace_id == workspace_id,
                models.TranslationMemoryEntry.source_text == source_text
            )
        )
        if dup_res.scalars().first():
            return  # Avoid duplicating exact sentences

        new_entry = models.TranslationMemoryEntry(
            id=uuid.uuid4(),
            workspace_id=workspace_id,
            source_text=source_text,
            target_text=target_text
        )
        db.add(new_entry)
        await db.commit()
