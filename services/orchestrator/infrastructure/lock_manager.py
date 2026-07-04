import os
import redis
from typing import Optional

class LockManager:
    """
    Redis-based Lock Manager with graceful in-memory dictionary fallback
    if Redis is unavailable or fails to connect.
    """
    def __init__(self):
        self.redis_client = None
        self.in_memory_locks = {}  # key -> owner_id

        redis_host = os.getenv("REDIS_HOST", "localhost")
        redis_port = int(os.getenv("REDIS_PORT", 6379))

        try:
            self.redis_client = redis.Redis(
                host=redis_host,
                port=redis_port,
                db=0,
                socket_connect_timeout=1,
                decode_responses=True
            )
            # Test connection
            self.redis_client.ping()
        except Exception:
            # Fall back to local memory storage
            self.redis_client = None

    async def acquire_lock(self, key: str, owner_id: str, ttl_seconds: int = 30) -> bool:
        """
        Attempts to acquire a lock for a key under a specified owner_id.
        Returns True if the lock was acquired, False otherwise.
        """
        if self.redis_client:
            try:
                success = self.redis_client.set(key, owner_id, ex=ttl_seconds, nx=True)
                return bool(success)
            except Exception:
                pass

        # In-memory Fallback
        if key in self.in_memory_locks:
            return self.in_memory_locks[key] == owner_id
        self.in_memory_locks[key] = owner_id
        return True

    async def release_lock(self, key: str, owner_id: str) -> bool:
        """
        Releases a lock for a key if it is owned by the requesting owner_id.
        Returns True on successful release, False otherwise.
        """
        if self.redis_client:
            try:
                current_owner = self.redis_client.get(key)
                if current_owner == owner_id:
                    self.redis_client.delete(key)
                    return True
                return False
            except Exception:
                pass

        # In-memory Fallback
        if self.in_memory_locks.get(key) == owner_id:
            del self.in_memory_locks[key]
            return True
        return False

    async def get_lock_owner(self, key: str) -> Optional[str]:
        """
        Retrieves the owner_id currently holding the lock for the given key.
        Returns None if the lock is free.
        """
        if self.redis_client:
            try:
                owner = self.redis_client.get(key)
                return owner if owner else None
            except Exception:
                pass

        return self.in_memory_locks.get(key)

# Singleton Lock Manager reference
lock_manager = LockManager()
