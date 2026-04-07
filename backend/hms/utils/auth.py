from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import current_app, g, request

from ..extensions import db
from ..models import User
from .responses import error_response


def create_access_token(user):
    expires_at = datetime.now(timezone.utc) + timedelta(
        hours=current_app.config["JWT_EXP_HOURS"]
    )
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "username": user.username,
        "exp": expires_at,
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET_KEY"], algorithm="HS256")


def decode_access_token(token):
    return jwt.decode(
        token,
        current_app.config["JWT_SECRET_KEY"],
        algorithms=["HS256"],
    )


def jwt_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return error_response("Missing or invalid authorization header", 401)

        token = auth_header.split(" ", 1)[1]
        try:
            payload = decode_access_token(token)
        except jwt.ExpiredSignatureError:
            return error_response("Token has expired", 401)
        except jwt.InvalidTokenError:
            return error_response("Invalid token", 401)

        user = db.session.get(User, int(payload["sub"]))
        if not user or not user.active:
            return error_response("User not found or inactive", 401)

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def role_required(*roles):
    def decorator(fn):
        @wraps(fn)
        @jwt_required
        def wrapper(*args, **kwargs):
            if g.current_user.role not in roles:
                return error_response("You are not authorized for this action", 403)
            return fn(*args, **kwargs)

        return wrapper

    return decorator
