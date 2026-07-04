from fastapi import Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

class StudioException(Exception):
    """
    Base Platform Exception for FilmAI Studio.
    """
    def __init__(self, error_code: str, message: str, status_code: int = 400, details: any = None):
        super().__init__(message)
        self.error_code = error_code
        self.message = message
        self.status_code = status_code
        self.details = details

class ValidationException(StudioException):
    def __init__(self, message: str = "Payload input validation failed", details: any = None):
        super().__init__("VALIDATION_FAILURE", message, status.HTTP_400_BAD_REQUEST, details)

class ResourceLockedException(StudioException):
    def __init__(self, message: str = "The requested resource is currently locked by another operation", details: any = None):
        super().__init__("RESOURCE_LOCKED", message, status.HTTP_409_CONFLICT, details)

class InsufficientCreditsException(StudioException):
    def __init__(self, message: str = "Insufficient credits balance to perform this operation", details: any = None):
        super().__init__("INSUFFICIENT_CREDITS", message, status.HTTP_402_PAYMENT_REQUIRED, details)

# FastAPI integration exception handlers registration helper
def register_studio_exception_handlers(app) -> None:
    @app.exception_handler(StudioException)
    async def studio_exception_handler(request: Request, exc: StudioException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error_code": exc.error_code,
                "message": exc.message,
                "details": exc.details
            }
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException):
        # Format standard FastAPI HTTPExceptions uniformly
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error_code": "STUDIO_ERROR",
                "message": exc.detail,
                "details": None
            }
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "error_code": "VALIDATION_FAILURE",
                "message": "Input payload schema validation failure",
                "details": exc.errors()
            }
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception):
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error_code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected error occurred inside the gateway pipelines",
                "details": str(exc)
            }
        )
