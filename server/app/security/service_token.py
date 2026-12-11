"""The tutor server's credential, checked the same way on every route it calls.

`X-Service-Token` says "this is the tutor server" — that header is given to that
process and to nothing else. Routes that take it still require the caller's own
token as well; a request with nobody signed in behind it has no business
spending the deployment's Gemini quota.
"""

import secrets as stdlib_secrets

from app.errors import Forbidden
from app.settings import settings


def require_service_token(x_service_token: str | None) -> None:
    """Refuse unless the request carries this deployment's tutor service token."""
    expected = settings().tutor_service_token
    if not expected or not x_service_token:
        raise Forbidden("This deployment has no tutor server configured.")
    # Constant-time: a token that can be guessed a character at a time is not a token.
    if not stdlib_secrets.compare_digest(x_service_token, expected):
        raise Forbidden("Not the tutor server.")
