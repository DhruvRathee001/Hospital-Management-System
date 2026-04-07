from datetime import date

from flask import Blueprint, request

from ..extensions import cache_service, db
from ..models import (
    Appointment,
    Department,
    DoctorAvailability,
    DoctorProfile,
    ExportJob,
    Notification,
    PatientProfile,
    User,
)
from ..tasks.jobs import send_daily_reminders, send_monthly_reports
from ..utils.auth import role_required
from ..utils.responses import error_response, success_response


bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@bp.get("/dashboard")
@role_required("admin")
def dashboard():
    cache_key = "admin:dashboard"
    cached = cache_service.get_json(cache_key) if cache_service else None
    if cached:
        return success_response(cached, "Dashboard fetched from cache")

    data = {
        "total_doctors": User.query.filter_by(role="doctor").count(),
        "total_patients": User.query.filter_by(role="patient").count(),
        "total_appointments": Appointment.query.count(),
        "upcoming_appointments": Appointment.query.filter(
            Appointment.appointment_date >= date.today()
        ).count(),
        "past_appointments": Appointment.query.filter(
            Appointment.appointment_date < date.today()
        ).count(),
    }
    if cache_service:
        cache_service.set_json(cache_key, data)
    return success_response(data)


@bp.get("/doctors")
@role_required("admin")
def doctors():
    search = request.args.get("search", "").strip().lower()
    query = User.query.filter_by(role="doctor")
    results = []
    for doctor in query.order_by(User.full_name.asc()).all():
        item = doctor.to_dict()
        if doctor.doctor_profile:
            item["doctor_profile"] = doctor.doctor_profile.to_dict()
        if search:
            searchable = " ".join(
                [
                    str(doctor.id),
                    doctor.username or "",
                    doctor.full_name or "",
                    doctor.email or "",
                    doctor.contact_number or "",
                    item.get("doctor_profile", {}).get("specialization") or "",
                    item.get("doctor_profile", {}).get("department_name") or "",
                ]
            ).lower()
            if search not in searchable:
                continue
        results.append(item)
    return success_response(results)


@bp.post("/doctors")
@role_required("admin")
def create_doctor():
    payload = request.get_json() or {}
    required = [
        "username",
        "email",
        "password",
        "full_name",
        "contact_number",
        "department_id",
        "specialization",
    ]
    missing = [field for field in required if not payload.get(field)]
    if missing:
        return error_response(f"Missing fields: {', '.join(missing)}")

    if User.query.filter(
        (User.username == payload["username"]) | (User.email == payload["email"])
    ).first():
        return error_response("Username or email already exists", 409)

    department = db.session.get(Department, int(payload["department_id"]))
    if not department:
        return error_response("Department not found", 404)

    user = User(
        username=payload["username"].strip(),
        email=payload["email"].strip().lower(),
        full_name=payload["full_name"].strip(),
        role="doctor",
        contact_number=payload["contact_number"].strip(),
    )
    user.set_password(payload["password"])
    db.session.add(user)
    db.session.flush()
    db.session.add(
        DoctorProfile(
            user_id=user.id,
            department_id=department.id,
            specialization=payload["specialization"].strip(),
            bio=payload.get("bio", "").strip(),
            years_experience=int(payload.get("years_experience") or 1),
            consultation_fee=int(payload.get("consultation_fee") or 500),
        )
    )
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
        cache_service.delete("departments:list")
    return success_response({"user": user.to_dict()}, "Doctor created", 201)


@bp.put("/doctors/<int:user_id>")
@role_required("admin")
def update_doctor(user_id):
    doctor = User.query.filter_by(id=user_id, role="doctor").first()
    if not doctor or not doctor.doctor_profile:
        return error_response("Doctor not found", 404)

    payload = request.get_json() or {}
    doctor.full_name = payload.get("full_name", doctor.full_name)
    doctor.email = payload.get("email", doctor.email)
    doctor.contact_number = payload.get("contact_number", doctor.contact_number)
    if payload.get("password"):
        doctor.set_password(payload["password"])

    profile = doctor.doctor_profile
    if payload.get("department_id"):
        department = db.session.get(Department, int(payload["department_id"]))
        if not department:
            return error_response("Department not found", 404)
        profile.department_id = department.id
    profile.specialization = payload.get("specialization", profile.specialization)
    profile.bio = payload.get("bio", profile.bio)
    profile.years_experience = int(payload.get("years_experience") or profile.years_experience)
    profile.consultation_fee = int(payload.get("consultation_fee") or profile.consultation_fee)
    db.session.commit()

    if cache_service:
        cache_service.clear_prefix("admin:")
        cache_service.delete("departments:list")
    return success_response({"user": doctor.to_dict(), "doctor_profile": profile.to_dict()}, "Doctor updated")


@bp.post("/doctors/<int:user_id>/blacklist")
@role_required("admin")
def blacklist_doctor(user_id):
    doctor = User.query.filter_by(id=user_id, role="doctor").first()
    if not doctor:
        return error_response("Doctor not found", 404)
    doctor.active = False
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
    return success_response(doctor.to_dict(), "Doctor blacklisted")


@bp.post("/doctors/<int:user_id>/activate")
@role_required("admin")
def activate_doctor(user_id):
    doctor = User.query.filter_by(id=user_id, role="doctor").first()
    if not doctor:
        return error_response("Doctor not found", 404)
    doctor.active = True
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
    return success_response(doctor.to_dict(), "Doctor activated")


@bp.delete("/doctors/<int:user_id>")
@role_required("admin")
def delete_doctor(user_id):
    doctor = User.query.filter_by(id=user_id, role="doctor").first()
    if not doctor:
        return error_response("Doctor not found", 404)
    if Appointment.query.filter_by(doctor_id=doctor.id).first():
        return error_response(
            "Doctor has appointment history and cannot be deleted. Blacklist the account instead.",
            409,
        )

    DoctorAvailability.query.filter_by(doctor_id=doctor.id).delete()
    Notification.query.filter_by(user_id=doctor.id).delete()
    if doctor.doctor_profile:
        db.session.delete(doctor.doctor_profile)
    db.session.delete(doctor)
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
        cache_service.delete("departments:list")
    return success_response(message="Doctor deleted")


@bp.get("/patients")
@role_required("admin")
def patients():
    search = request.args.get("search", "").strip().lower()
    query = User.query.filter_by(role="patient")
    rows = query.order_by(User.full_name.asc()).all()
    return success_response(
        [
            {
                **row.to_dict(),
                "patient_profile": row.patient_profile.to_dict() if row.patient_profile else None,
            }
            for row in rows
            if not search
            or search
            in " ".join(
                [
                    str(row.id),
                    row.username or "",
                    row.full_name or "",
                    row.email or "",
                    row.contact_number or "",
                    row.patient_profile.gender if row.patient_profile else "",
                    row.patient_profile.blood_group if row.patient_profile else "",
                    row.patient_profile.emergency_contact if row.patient_profile else "",
                ]
            ).lower()
        ]
    )


@bp.put("/patients/<int:user_id>")
@role_required("admin")
def update_patient(user_id):
    patient = User.query.filter_by(id=user_id, role="patient").first()
    if not patient:
        return error_response("Patient not found", 404)
    payload = request.get_json() or {}
    patient.full_name = payload.get("full_name", patient.full_name)
    patient.email = payload.get("email", patient.email)
    patient.contact_number = payload.get("contact_number", patient.contact_number)
    if patient.patient_profile:
        patient.patient_profile.age = int(payload.get("age") or patient.patient_profile.age)
        patient.patient_profile.gender = payload.get("gender", patient.patient_profile.gender)
        patient.patient_profile.address = payload.get("address", patient.patient_profile.address)
        patient.patient_profile.blood_group = payload.get("blood_group", patient.patient_profile.blood_group)
        patient.patient_profile.emergency_contact = payload.get(
            "emergency_contact",
            patient.patient_profile.emergency_contact,
        )
    db.session.commit()
    return success_response({"user": patient.to_dict()}, "Patient updated")


@bp.post("/patients/<int:user_id>/blacklist")
@role_required("admin")
def blacklist_patient(user_id):
    patient = User.query.filter_by(id=user_id, role="patient").first()
    if not patient:
        return error_response("Patient not found", 404)
    patient.active = False
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
    return success_response(patient.to_dict(), "Patient blacklisted")


@bp.post("/patients/<int:user_id>/activate")
@role_required("admin")
def activate_patient(user_id):
    patient = User.query.filter_by(id=user_id, role="patient").first()
    if not patient:
        return error_response("Patient not found", 404)
    patient.active = True
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
    return success_response(patient.to_dict(), "Patient activated")


@bp.delete("/patients/<int:user_id>")
@role_required("admin")
def delete_patient(user_id):
    patient = User.query.filter_by(id=user_id, role="patient").first()
    if not patient:
        return error_response("Patient not found", 404)
    if Appointment.query.filter_by(patient_id=patient.id).first() or ExportJob.query.filter_by(patient_id=patient.id).first():
        return error_response(
            "Patient has appointment or export history and cannot be deleted. Blacklist the account instead.",
            409,
        )

    Notification.query.filter_by(user_id=patient.id).delete()
    if patient.patient_profile:
        db.session.delete(patient.patient_profile)
    db.session.delete(patient)
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
        cache_service.delete(f"patient-history:all:{patient.id}")
    return success_response(message="Patient deleted")


@bp.get("/appointments")
@role_required("admin")
def appointments():
    search = request.args.get("search", "").strip().lower()
    scope = request.args.get("scope", "").strip().lower()

    query = Appointment.query
    if scope == "upcoming":
        query = query.filter(Appointment.appointment_date >= date.today())
    elif scope == "past":
        query = query.filter(Appointment.appointment_date < date.today())

    rows = query.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc()).all()
    data = [row.to_dict() for row in rows]
    if search:
        data = [
            row
            for row in data
            if search in (row["doctor_name"] or "").lower()
            or search in (row["patient_name"] or "").lower()
            or search in (row["department"] or "").lower()
            or search in (row["status"] or "").lower()
            or search in (row["appointment_date"] or "").lower()
            or search in (row["appointment_time"] or "").lower()
            or search in (row["reason"] or "").lower()
            or search in (row["symptoms"] or "").lower()
        ]
    return success_response(data)


@bp.get("/patients/<int:user_id>/history")
@role_required("admin")
def patient_history(user_id):
    patient = User.query.filter_by(id=user_id, role="patient").first()
    if not patient:
        return error_response("Patient not found", 404)

    cache_key = f"patient-history:all:{patient.id}"
    cached = cache_service.get_json(cache_key) if cache_service else None
    if cached:
        return success_response(
            {
                "patient": {
                    **patient.to_dict(),
                    "patient_profile": patient.patient_profile.to_dict() if patient.patient_profile else None,
                },
                "appointments": cached,
            },
            "Patient treatment history fetched from cache",
        )

    appointments = (
        Appointment.query.filter_by(patient_id=patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )
    data = [row.to_dict() for row in appointments]
    if cache_service:
        cache_service.set_json(cache_key, data)
    return success_response(
        {
            "patient": {
                **patient.to_dict(),
                "patient_profile": patient.patient_profile.to_dict() if patient.patient_profile else None,
            },
            "appointments": data,
        }
    )


@bp.post("/jobs/daily-reminders")
@role_required("admin")
def trigger_daily_reminders():
    result = send_daily_reminders.delay()
    return success_response({"task_id": result.id}, "Daily reminder job queued", 202)


@bp.post("/jobs/monthly-reports")
@role_required("admin")
def trigger_monthly_reports():
    result = send_monthly_reports.delay("current")
    return success_response(
        {"task_id": result.id},
        "Monthly report job queued for the current month",
        202,
    )
