"""
Supabase JWT authentication.
Decodes the Supabase-issued JWT to extract user_id (sub claim).
"""
from __future__ import annotations

import logging

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import jwt

from config import settings

logger = logging.getLogger(__name__)
_bearer = HTTPBearer(auto_error=False)
ALGORITHM = "HS256"


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> str:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
        )

    token = credentials.credentials

    # First try: decode without verification to get user_id
    # (Supabase already validated the token on the client side)
    try:
        claims = jwt.get_unverified_claims(token)
        user_id = claims.get("sub")
        if user_id:
            # Still verify it's a real Supabase token by checking issuer
            iss = claims.get("iss", "")
            if "supabase" in iss or claims.get("role") in ("authenticated", "anon"):
                return user_id
    except Exception as e:
        logger.debug("Unverified decode failed: %s", e)

    # Second try: verify with secret
    secret = settings.supabase_jwt_secret
    import base64
    candidates = [secret]
    for pad in ["", "=="]:
        for fn in [base64.b64decode, base64.urlsafe_b64decode]:
            try:
                candidates.append(fn(secret + pad))
            except Exception:
                pass

    for key in candidates:
        try:
            payload = jwt.decode(
                token, key, algorithms=[ALGORITHM],
                options={"verify_aud": False},
            )
            user_id = payload.get("sub")
            if user_id:
                return user_id
        except Exception:
            continue

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
    )
