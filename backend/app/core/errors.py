from __future__ import annotations

from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class AppError(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: str = "APP_ERROR",
        status_code: int = 400,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}


def error_body(
    message: str,
    *,
    code: str = "ERROR",
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {"error": {"code": code, "message": message, "details": details or {}}}


async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    body = error_body(exc.message, code=exc.code, details=exc.details)
    # Flatten AI quota / login codes for Next-compatible clients.
    if exc.code in {"AI_QUOTA_EXCEEDED", "AI_LOGIN_REQUIRED", "AI_BUSY"}:
        flat = {
            "error": exc.message,
            "code": exc.code,
            **{k: v for k, v in (exc.details or {}).items() if k != "issues"},
        }
        return JSONResponse(status_code=exc.status_code, content=flat)
    return JSONResponse(status_code=exc.status_code, content=body)


async def http_exception_handler(
    _request: Request, exc: StarletteHTTPException
) -> JSONResponse:
    detail = exc.detail
    if isinstance(detail, dict) and "error" in detail:
        return JSONResponse(status_code=exc.status_code, content=detail)
    message = detail if isinstance(detail, str) else "Request failed"
    code = "HTTP_ERROR"
    if exc.status_code == 401:
        code = "UNAUTHORIZED"
    elif exc.status_code == 403:
        code = "FORBIDDEN"
    elif exc.status_code == 404:
        code = "NOT_FOUND"
    elif exc.status_code == 429:
        code = "RATE_LIMITED"
    return JSONResponse(
        status_code=exc.status_code,
        content=error_body(message, code=code),
    )


async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content=error_body(
            "Invalid input",
            code="VALIDATION_ERROR",
            details={"issues": exc.errors()},
        ),
    )
