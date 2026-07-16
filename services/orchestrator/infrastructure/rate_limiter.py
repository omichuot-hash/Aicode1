import os
import time
from typing import Dict, Tuple
from fastapi import Request, status
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    IP-based Rate Limiter using a Token Bucket algorithm.
    Allows up to 'max_requests' per 'window_seconds'.
    """
    def __init__(
        self,
        app,
        max_requests: int = 120,
        window_seconds: int = 60
    ):
        super().__init__(app)
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        # IP -> (tokens, last_update_time)
        self.buckets: Dict[str, Tuple[float, float]] = {}

    async def dispatch(self, request: Request, call_next):
        client_ip = request.client.host if request.client else "unknown"
        
        # Bypass OPTIONS preflight requests, health checks and test environments
        if request.method == "OPTIONS" or (os.getenv("PYTEST_CURRENT_TEST") and request.url.path != "/test") or request.url.path.startswith("/health") or request.url.path.startswith("/api/v1/health"):
            return await call_next(request)
            
        current_time = time.time()
        
        # Retrieve or initialize bucket
        tokens, last_update = self.buckets.get(
            client_ip,
            (float(self.max_requests), current_time)
        )
        
        # Calculate refill
        elapsed = current_time - last_update
        refill_rate = self.max_requests / self.window_seconds
        tokens = min(float(self.max_requests), tokens + elapsed * refill_rate)
        
        # Check tokens
        if tokens < 1.0:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "error_code": "RATE_LIMIT_EXCEEDED",
                    "message": "Too many requests. Please try again later.",
                    "details": {
                        "client_ip": client_ip,
                        "retry_after_seconds": int(self.window_seconds / self.max_requests)
                    }
                }
            )
            
        # Consume 1 token
        self.buckets[client_ip] = (tokens - 1.0, current_time)
        
        return await call_next(request)
