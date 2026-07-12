import logging
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator import models

logger = logging.getLogger("AssetManager")

class AssetManager:
    async def register_asset_version(
        self,
        project_id: str,
        file_url: str,
        file_type: str,
        filename: str,
        seed: Optional[int],
        metadata_json: Dict[str, Any],
        db: AsyncSession
    ) -> models.MediaAsset:
        """Catalog a new asset item preserving version history chains."""
        import uuid
        proj_uuid = uuid.UUID(project_id) if isinstance(project_id, str) else project_id
        
        # Build asset metadata carrying version history details
        new_asset = models.MediaAsset(
            project_id=proj_uuid,
            file_url=file_url,
            file_type=file_type,
            filename=filename,
            seed=seed,
            duration_seconds=0.0
        )
        # Store tag metadata carrying version tracking
        new_asset.metadata_json = metadata_json
        
        db.add(new_asset)
        await db.commit()
        await db.refresh(new_asset)
        return new_asset

    async def search_assets(
        self,
        project_id: str,
        query_tag: str,
        db: AsyncSession
    ) -> List[models.MediaAsset]:
        """Query matching assets using parsed tags inside metadataJson column."""
        import uuid
        proj_uuid = uuid.UUID(project_id) if isinstance(project_id, str) else project_id
        
        # Retrieve all assets for the project
        res = await db.execute(
            select(models.MediaAsset)
            .where(models.MediaAsset.project_id == proj_uuid)
        )
        all_assets = res.scalars().all()
        
        # Simple inline JSON catalog tags filters
        matched = []
        q_lower = query_tag.lower()
        for asset in all_assets:
            meta = asset.metadata_json or {}
            # Match keywords, descriptions, or visual prompts
            tags = [t.lower() for t in meta.get("tags", [])]
            filename = asset.filename.lower()
            if q_lower in tags or q_lower in filename or q_lower in asset.file_type.lower():
                matched.append(asset)
                
        return matched
