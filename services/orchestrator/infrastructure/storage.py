import os
import shutil
import hashlib
from typing import Dict, Any, Optional
from services.orchestrator.infrastructure.config_manager import infra_config
from services.orchestrator.infrastructure.logging_engine import studio_logger
from services.orchestrator.infrastructure.error_handler import ValidationException

class StorageProvider:
    """
    Abstract Base Class for File Storage Providers.
    """
    def save_file(self, file_content: bytes, destination_path: str) -> str:
        raise NotImplementedError()

    def get_file(self, file_path: str) -> bytes:
        raise NotImplementedError()

    def delete_file(self, file_path: str) -> bool:
        raise NotImplementedError()

class LocalStorageProvider(StorageProvider):
    """
    Local Storage Fallback Provider mimicking S3 bucket partitions locally.
    """
    def __init__(self, base_dir: str = None):
        self.base_dir = base_dir or infra_config.STORAGE_LOCAL_PATH
        os.makedirs(self.base_dir, exist_ok=True)

    def _safe_resolve(self, relative_path: str) -> str:
        real_base = os.path.realpath(self.base_dir)
        full_path = os.path.join(self.base_dir, relative_path.lstrip("/\\"))
        real_dest = os.path.realpath(full_path)
        # Verify that resolved path sits within base directory limits
        if not real_dest.startswith(real_base):
             raise ValidationException("Path traversal exploit attempt blocked")
        return real_dest

    def save_file(self, file_content: bytes, destination_path: str) -> str:
        # Check size constraints
        if len(file_content) > infra_config.STORAGE_MAX_SIZE_BYTES:
            raise ValidationException(
                message=f"Uploaded file exceeds configuration size caps: {len(file_content)} bytes"
            )
            
        full_path = self._safe_resolve(destination_path)
        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        
        with open(full_path, "wb") as f:
            f.write(file_content)
            
        studio_logger.info(
            f"File successfully saved to local storage",
            extra={"extra_attrs": {"destination_path": destination_path, "size": len(file_content)}}
        )
        return destination_path

    def get_file(self, file_path: str) -> bytes:
        full_path = self._safe_resolve(file_path)
        if not os.path.exists(full_path):
             raise FileNotFoundError(f"Requested storage asset path not found: {file_path}")
        with open(full_path, "rb") as f:
             return f.read()

    def delete_file(self, file_path: str) -> bool:
        full_path = self._safe_resolve(file_path)
        if os.path.exists(full_path):
            os.remove(full_path)
            return True
        return False

class UploadService:
    """
    Validation and metadata registration wrapper for files enqueuing.
    """
    def __init__(self, provider: StorageProvider = None):
        self.provider = provider or LocalStorageProvider()

    def handle_upload(self, raw_data: bytes, filename: str, allowed_extensions: tuple = None) -> Dict[str, Any]:
        # 1. Check empty file
        if not raw_data or len(raw_data) == 0:
            raise ValidationException("Upload Failed: File is empty.")

        # 2. Check size cap (100MB general limit)
        if len(raw_data) > 100 * 1024 * 1024:
            raise ValidationException("Upload Failed: File size exceeds the 100MB limit.")

        # 3. Check extension — only validate if caller provides an explicit allowlist
        file_ext = os.path.splitext(filename)[1].lower()
        if allowed_extensions is not None and file_ext not in allowed_extensions:
            raise ValidationException(f"Upload Failed: Extension '{file_ext}' is not allowed. Accepted: {allowed_extensions}")

        # Validate checksum hash
        checksum = hashlib.sha256(raw_data).hexdigest()
        destination = f"uploads/{checksum}{file_ext}"
        
        saved_path = self.provider.save_file(raw_data, destination)
        
        return {
            "saved_path": saved_path,
            "filename": filename,
            "size_bytes": len(raw_data),
            "checksum": checksum
        }
