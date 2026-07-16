"""
error_handler.py — Centralized exception handling for FilmAI Studio Orchestrator.

Features:
  - Standardized JSON error envelope: {error_code, message, details, request_id}
  - Request correlation ID propagation (X-Request-ID header)
  - Structured logging for all unhandled exceptions
  - Distinct handlers for Studio domain errors, HTTP errors, validation errors
"""

import logging
import uuid as uuid_lib
from fastapi import Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("filmai.gateway")


# ── Domain Exception Hierarchy ─────────────────────────────────────────────

class StudioException(Exception):
    """Base Platform Exception for FilmAI Studio."""
    def __init__(
        self,
        error_code: str,
        message: str,
        status_code: int = 400,
        details: object = None
    ):
        super().__init__(message)
        self.error_code = error_code
        self.message = message
        self.status_code = status_code
        self.details = details


class ValidationException(StudioException):
    def __init__(self, message: str = "Payload input validation failed", details: object = None):
        super().__init__("VALIDATION_FAILURE", message, status.HTTP_400_BAD_REQUEST, details)


class ResourceLockedException(StudioException):
    def __init__(
        self,
        message: str = "The requested resource is currently locked by another operation",
        details: object = None
    ):
        super().__init__("RESOURCE_LOCKED", message, status.HTTP_409_CONFLICT, details)


class InsufficientCreditsException(StudioException):
    def __init__(
        self,
        message: str = "Insufficient credits balance to perform this operation",
        details: object = None
    ):
        super().__init__("INSUFFICIENT_CREDITS", message, status.HTTP_402_PAYMENT_REQUIRED, details)


class PermissionDeniedException(StudioException):
    def __init__(
        self,
        message: str = "You do not have permission to perform this action",
        details: object = None
    ):
        super().__init__("PERMISSION_DENIED", message, status.HTTP_403_FORBIDDEN, details)


class ResourceNotFoundException(StudioException):
    def __init__(
        self,
        resource: str = "Resource",
        details: object = None
    ):
        super().__init__(
            "RESOURCE_NOT_FOUND",
            f"{resource} not found.",
            status.HTTP_404_NOT_FOUND,
            details
        )


# ── Helper: extract or generate request correlation ID ────────────────────

def _get_request_id(request: Request) -> str:
    """Extract X-Request-ID from headers or generate a new one."""
    return request.headers.get("x-request-id", str(uuid_lib.uuid4()))


def _error_envelope(
    error_code: str,
    message: str,
    request_id: str,
    details: object = None
) -> dict:
    """Standard JSON error response envelope."""
    return {
        "error_code": error_code,
        "message": message,
        "request_id": request_id,
        "details": details
    }


# ── FastAPI Exception Handler Registration ────────────────────────────────

def register_studio_exception_handlers(app) -> None:
    """Register all global exception handlers on the FastAPI application."""

    @app.exception_handler(StudioException)
    async def studio_exception_handler(request: Request, exc: StudioException):
        request_id = _get_request_id(request)
        if exc.status_code >= 500:
            logger.error(
                "StudioException [%s] %s — %s | request_id=%s",
                exc.error_code, exc.status_code, exc.message, request_id
            )
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_envelope(exc.error_code, exc.message, request_id, exc.details),
            headers={"X-Request-ID": request_id}
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException):
        """Uniform format for all standard FastAPI/Starlette HTTP exceptions."""
        request_id = _get_request_id(request)
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_envelope("HTTP_ERROR", str(exc.detail), request_id),
            headers={"X-Request-ID": request_id}
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        """422 → 400 downgrade with structured validation error detail."""
        request_id = _get_request_id(request)
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=_error_envelope(
                "VALIDATION_FAILURE",
                "Input payload schema validation failed",
                request_id,
                exc.errors()
            ),
            headers={"X-Request-ID": request_id}
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception):
        """Catch-all handler for unexpected errors. Logs with full stack trace."""
        request_id = _get_request_id(request)
        logger.exception(
            "Unhandled exception [%s %s] | request_id=%s",
            request.method,
            request.url.path,
            request_id,
            exc_info=exc
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_envelope(
                "INTERNAL_SERVER_ERROR",
                "An unexpected error occurred inside the gateway pipelines",
                request_id,
                # Only include exception detail in non-production environments
                str(exc) if __debug__ else None
            ),
            headers={"X-Request-ID": request_id}
        )
