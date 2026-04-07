from flask import Blueprint, g, request

from ..extensions import db
from ..models import Notification, PatientProfile, User
from ..utils.auth import create_access_token, jwt_required
from ..utils.responses import error_response, success_response


bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@bp.post("/register")
def register():
    payload = request.get_json() or {}
    required = ["username", "email", "password", "full_name", "contact_number"]
    missing = [field for field in required if not payload.get(field)]
    if missing:
        return error_response(f"Missing fields: {', '.join(missing)}")

    if User.query.filter(
        (User.username == payload["username"]) | (User.email == payload["email"])
    ).first():
        return error_response("Username or email already exists", 409)

    user = User(
        username=payload["username"].strip(),
        email=payload["email"].strip().lower(),
        full_name=payload["full_name"].strip(),
        role="patient",
        contact_number=payload["contact_number"].strip(),
        active=True,
    )
    user.set_password(payload["password"])
    db.session.add(user)
    db.session.flush()
    db.session.add(
        PatientProfile(
            user_id=user.id,
            age=int(payload.get("age") or 0),
            gender=payload.get("gender") or "Unknown",
            address=payload.get("address") or "",
            blood_group=payload.get("blood_group") or "NA",
            emergency_contact=payload.get("emergency_contact") or "",
        )
    )
    db.session.commit()

    return success_response(
        {
            "token": create_access_token(user),
            "user": {
                **user.to_dict(),
                "patient_profile": user.patient_profile.to_dict(),
            },
        },
        "Patient registered successfully",
        201,
    )


@bp.post("/login")
def login():
    payload = request.get_json() or {}
    user = User.query.filter_by(username=payload.get("username", "").strip()).first()
    if not user or not user.check_password(payload.get("password", "")):
        return error_response("Invalid username or password", 401)
    if not user.active:
        return error_response("This account is inactive", 403)

    data = user.to_dict()
    if user.doctor_profile:
        data["doctor_profile"] = user.doctor_profile.to_dict()
    if user.patient_profile:
        data["patient_profile"] = user.patient_profile.to_dict()
    return success_response(
        {"token": create_access_token(user), "user": data},
        "Login successful",
    )


@bp.get("/me")
@jwt_required
def me():
    user = g.current_user
    data = user.to_dict()
    if user.doctor_profile:
        data["doctor_profile"] = user.doctor_profile.to_dict()
    if user.patient_profile:
        data["patient_profile"] = user.patient_profile.to_dict()
    return success_response(data)


@bp.get("/notifications")
@jwt_required
def notifications():
    rows = (
        Notification.query.filter_by(user_id=g.current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )
    return success_response([row.to_dict() for row in rows])


@bp.post("/notifications/<int:notification_id>/read")
@jwt_required
def mark_notification_read(notification_id):
    notification = Notification.query.filter_by(
        id=notification_id,
        user_id=g.current_user.id,
    ).first()
    if not notification:
        return error_response("Notification not found", 404)
    notification.is_read = True
    db.session.commit()
    return success_response(notification.to_dict(), "Notification updated")


@bp.delete("/notifications/<int:notification_id>")
@jwt_required
def delete_notification(notification_id):
    notification = Notification.query.filter_by(
        id=notification_id,
        user_id=g.current_user.id,
    ).first()
    if not notification:
        return error_response("Notification not found", 404)
    db.session.delete(notification)
    db.session.commit()
    return success_response(message="Notification removed")
