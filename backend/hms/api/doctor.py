from datetime import date, timedelta

from flask import Blueprint, g, request

from ..extensions import cache_service, db
from ..models import Appointment, DoctorAvailability, Notification, Treatment, User
from ..services.appointments import parse_date, parse_time
from ..utils.auth import role_required
from ..utils.responses import error_response, success_response


bp = Blueprint("doctor", __name__, url_prefix="/api/doctor")


@bp.get("/dashboard")
@role_required("doctor")
def dashboard():
    today = date.today()
    week_end = today + timedelta(days=7)
    appointments = Appointment.query.filter_by(doctor_id=g.current_user.id).all()
    upcoming = [row.to_dict() for row in appointments if row.appointment_date >= today]
    today_rows = [row for row in upcoming if row["appointment_date"] == today.isoformat()]
    week_rows = [
        row for row in upcoming if today.isoformat() <= row["appointment_date"] <= week_end.isoformat()
    ]
    patient_ids = sorted({appointment.patient_id for appointment in appointments})
    patients = [db.session.get(User, patient_id).to_dict() for patient_id in patient_ids]
    return success_response(
        {
            "today_appointments": today_rows,
            "week_appointments": week_rows,
            "patients": patients,
        }
    )


@bp.get("/appointments")
@role_required("doctor")
def appointments():
    rows = (
        Appointment.query.filter_by(doctor_id=g.current_user.id)
        .order_by(Appointment.appointment_date.asc(), Appointment.appointment_time.asc())
        .all()
    )
    return success_response([row.to_dict() for row in rows])


@bp.get("/availability")
@role_required("doctor")
def availability():
    rows = (
        DoctorAvailability.query.filter_by(doctor_id=g.current_user.id)
        .order_by(DoctorAvailability.available_date.asc(), DoctorAvailability.start_time.asc())
        .all()
    )
    return success_response([row.to_dict() for row in rows])


@bp.put("/availability")
@role_required("doctor")
def update_availability():
    payload = request.get_json() or {}
    slots = payload.get("slots", [])
    DoctorAvailability.query.filter_by(doctor_id=g.current_user.id).delete()
    for slot in slots:
        db.session.add(
            DoctorAvailability(
                doctor_id=g.current_user.id,
                available_date=parse_date(slot["available_date"]),
                start_time=parse_time(slot["start_time"]),
                end_time=parse_time(slot["end_time"]),
            )
        )
    db.session.commit()
    if cache_service:
        cache_service.delete("departments:list")
    return success_response(message="Availability updated")


@bp.patch("/appointments/<int:appointment_id>/status")
@role_required("doctor")
def update_appointment_status(appointment_id):
    appointment = Appointment.query.filter_by(
        id=appointment_id,
        doctor_id=g.current_user.id,
    ).first()
    if not appointment:
        return error_response("Appointment not found", 404)

    next_status = (request.get_json() or {}).get("status")
    if next_status not in {"Completed", "Cancelled"}:
        return error_response("Status must be Completed or Cancelled")
    if appointment.status != "Booked":
        return error_response("Only booked appointments can be updated")

    appointment.status = next_status
    db.session.add(
        Notification(
            user_id=appointment.patient_id,
            title="Appointment Status Updated",
            message=f"Your appointment with {g.current_user.full_name} is now {next_status}.",
            kind="appointment",
        )
    )
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
        cache_service.delete(f"patient-history:all:{appointment.patient_id}")
    return success_response(appointment.to_dict(), "Appointment updated")


@bp.put("/appointments/<int:appointment_id>/treatment")
@role_required("doctor")
def upsert_treatment(appointment_id):
    appointment = Appointment.query.filter_by(
        id=appointment_id,
        doctor_id=g.current_user.id,
    ).first()
    if not appointment:
        return error_response("Appointment not found", 404)
    if appointment.status != "Completed":
        return error_response("Treatment can be saved only for completed appointments")

    payload = request.get_json() or {}
    required = ["diagnosis", "prescription", "notes"]
    missing = [field for field in required if not payload.get(field)]
    if missing:
        return error_response(f"Missing fields: {', '.join(missing)}")

    treatment = appointment.treatment or Treatment(appointment_id=appointment.id)
    treatment.diagnosis = payload["diagnosis"]
    treatment.prescription = payload["prescription"]
    treatment.notes = payload["notes"]
    treatment.follow_up_date = parse_date(payload["follow_up_date"]) if payload.get("follow_up_date") else None
    db.session.add(treatment)
    db.session.add(
        Notification(
            user_id=appointment.patient_id,
            title="Treatment Notes Updated",
            message=f"Treatment details were added for your visit with {g.current_user.full_name}.",
            kind="treatment",
        )
    )
    db.session.commit()
    if cache_service:
        cache_service.set_json(
            f"patient-history:all:{appointment.patient_id}",
            [
                row.to_dict()
                for row in Appointment.query.filter_by(patient_id=appointment.patient_id)
                .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
                .all()
            ],
        )
    return success_response(treatment.to_dict(), "Treatment saved")


@bp.get("/patients/<int:patient_id>/history")
@role_required("doctor")
def patient_history(patient_id):
    relationship_exists = Appointment.query.filter_by(
        doctor_id=g.current_user.id,
        patient_id=patient_id,
    ).first()
    if not relationship_exists:
        return error_response("You are not authorized to view this patient's history", 403)

    cache_key = f"patient-history:all:{patient_id}"
    cached = cache_service.get_json(cache_key) if cache_service else None
    if cached:
        return success_response(cached, "Complete patient history fetched from cache")

    appointments = (
        Appointment.query.filter_by(patient_id=patient_id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )
    data = [row.to_dict() for row in appointments]
    if cache_service:
        cache_service.set_json(cache_key, data)
    return success_response(data, "Complete patient history fetched")
