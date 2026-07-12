from typing import TypedDict, Optional

class GlossaryTerm(TypedDict):
    source_term: str
    target_term: str
    category: Optional[str]
    priority: int
