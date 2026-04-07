from datetime import date

from flask import Blueprint, current_app, request

from ..extensions import cache_service
from ..models import Department, DoctorAvailability, User
from ..services.appointments import next_seven_dates
from ..utils.responses import success_response


bp = Blueprint("common", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    return success_response(
        {
            "app": "Hospital Management System",
            "cache_backend": cache_service.backend_name if cache_service else "unknown",
            "celery_eager": current_app.config["CELERY_TASK_ALWAYS_EAGER"],
            "redis_url": current_app.config["REDIS_URL"],
        }
    )


@bp.get("/departments")
def departments():
    cached = cache_service.get_json("departments:list") if cache_service else None
    if cached:
        return success_response(cached, "Departments fetched from cache")

    rows = [department.to_dict() for department in Department.query.order_by(Department.name.asc()).all()]
    if cache_service:
        cache_service.set_json("departments:list", rows)
    return success_response(rows)


@bp.get("/doctors")
def doctors():
    search = request.args.get("search", "").strip().lower()
    specialization = request.args.get("specialization", "").strip().lower()
    date_filter = request.args.get("date", "").strip()

    query = User.query.filter_by(role="doctor", active=True).order_by(User.full_name.asc())
    if search:
        query = query.filter(User.full_name.ilike(f"%{search}%"))

    allowed_dates = {day.isoformat() for day in next_seven_dates()}
    results = []
    for doctor in query.all():
        profile = doctor.doctor_profile
        if not profile:
            continue
        if specialization and specialization not in profile.specialization.lower():
            continue

        availability_query = DoctorAvailability.query.filter_by(doctor_id=doctor.id)
        if date_filter and date_filter in allowed_dates:
            availability_query = availability_query.filter_by(available_date=date.fromisoformat(date_filter))
        else:
            availability_query = availability_query.filter(
                DoctorAvailability.available_date.in_(next_seven_dates())
            )
        results.append(
            {
                **doctor.to_dict(),
                "doctor_profile": profile.to_dict(),
                "availability": [
                    slot.to_dict()
                    for slot in availability_query.order_by(DoctorAvailability.available_date.asc()).all()
                ],
            }
        )
    return success_response(results)
