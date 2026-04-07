from datetime import date
from pathlib import Path

from flask import Blueprint, g, request, send_file

from ..extensions import cache_service, db
from ..models import Appointment, ExportJob, Notification, PatientProfile
from ..services.appointments import (
    doctor_has_conflict,
    doctor_is_available,
    parse_date,
    parse_time,
)
from ..tasks.jobs import export_patient_treatments
from ..utils.auth import role_required
from ..utils.responses import error_response, success_response


bp = Blueprint("patient", __name__, url_prefix="/api/patient")


@bp.get("/dashboard")
@role_required("patient")
def dashboard():
    appointments = (
        Appointment.query.filter_by(patient_id=g.current_user.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )
    upcoming = [row.to_dict() for row in appointments if row.appointment_date >= date.today()]
    history = [row.to_dict() for row in appointments if row.appointment_date < date.today() or row.status != "Booked"]
    return success_response(
        {
            "upcoming_appointments": upcoming,
            "appointment_history": history,
            "profile": g.current_user.patient_profile.to_dict() if g.current_user.patient_profile else None,
        }
    )


@bp.put("/profile")
@role_required("patient")
def update_profile():
    payload = request.get_json() or {}
    g.current_user.full_name = payload.get("full_name", g.current_user.full_name)
    g.current_user.email = payload.get("email", g.current_user.email)
    g.current_user.contact_number = payload.get("contact_number", g.current_user.contact_number)

    profile = g.current_user.patient_profile
    if not profile:
        profile = PatientProfile(user_id=g.current_user.id)
        db.session.add(profile)
    profile.age = int(payload.get("age") or profile.age or 0)
    profile.gender = payload.get("gender", profile.gender)
    profile.address = payload.get("address", profile.address)
    profile.blood_group = payload.get("blood_group", profile.blood_group)
    profile.emergency_contact = payload.get("emergency_contact", profile.emergency_contact)
    db.session.commit()
    return success_response({"user": g.current_user.to_dict(), "profile": profile.to_dict()}, "Profile updated")


@bp.get("/appointments")
@role_required("patient")
def appointments():
    rows = (
        Appointment.query.filter_by(patient_id=g.current_user.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )
    return success_response([row.to_dict() for row in rows])


@bp.post("/appointments")
@role_required("patient")
def book_appointment():
    payload = request.get_json() or {}
    required = ["doctor_id", "appointment_date", "appointment_time", "reason"]
    missing = [field for field in required if not payload.get(field)]
    if missing:
        return error_response(f"Missing fields: {', '.join(missing)}")

    appointment_date = parse_date(payload["appointment_date"])
    appointment_time = parse_time(payload["appointment_time"])
    doctor_id = int(payload["doctor_id"])

    if doctor_has_conflict(doctor_id, appointment_date, appointment_time):
        return error_response("This doctor already has an appointment at the chosen date and time", 409)
    if not doctor_is_available(doctor_id, appointment_date, appointment_time):
        return error_response("Doctor is not available for the chosen slot", 409)

    appointment = Appointment(
        doctor_id=doctor_id,
        patient_id=g.current_user.id,
        appointment_date=appointment_date,
        appointment_time=appointment_time,
        status="Booked",
        reason=payload["reason"],
        symptoms=payload.get("symptoms", payload["reason"]),
    )
    db.session.add(appointment)
    db.session.commit()
    if cache_service:
        cache_service.clear_prefix("admin:")
        cache_service.delete(f"patient-history:all:{g.current_user.id}")
    return success_response(appointment.to_dict(), "Appointment booked", 201)


@bp.put("/appointments/<int:appointment_id>")
@role_required("patient")
def update_appointment(appointment_id):
    appointment = Appointment.query.filter_by(
        id=appointment_id,
        patient_id=g.current_user.id,
    ).first()
    if not appointment:
        return error_response("Appointment not found", 404)
    if appointment.status != "Booked":
        return error_response("Only booked appointments can be changed")

    payload = request.get_json() or {}
    action = payload.get("action", "reschedule")
    if action == "cancel":
        appointment.status = "Cancelled"
        db.session.commit()
        if cache_service:
            cache_service.clear_prefix("admin:")
            cache_service.delete(f"patient-history:all:{g.current_user.id}")
        return success_response(appointment.to_dict(), "Appointment cancelled")

    new_date = parse_date(payload["appointment_date"])
    new_time = parse_time(payload["appointment_time"])
    if doctor_has_conflict(appointment.doctor_id, new_date, new_time, exclude_id=appointment.id):
        return error_response("This doctor already has an appointment at the chosen date and time", 409)
    if not doctor_is_available(appointment.doctor_id, new_date, new_time):
        return error_response("Doctor is not available for the chosen slot", 409)

    appointment.appointment_date = new_date
    appointment.appointment_time = new_time
    appointment.reason = payload.get("reason", appointment.reason)
    appointment.symptoms = payload.get("symptoms", appointment.symptoms)
    db.session.commit()
    if cache_service:
        cache_service.delete(f"patient-history:all:{g.current_user.id}")
    return success_response(appointment.to_dict(), "Appointment rescheduled")


@bp.get("/treatments")
@role_required("patient")
def treatments():
    rows = (
        Appointment.query.filter_by(patient_id=g.current_user.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )
    return success_response([row.to_dict() for row in rows if row.treatment])


@bp.post("/exports")
@role_required("patient")
def create_export():
    export_job = ExportJob(patient_id=g.current_user.id, status="Queued")
    db.session.add(export_job)
    db.session.add(
        Notification(
            user_id=g.current_user.id,
            title="Treatment Export Queued",
            message="Your CSV export request has been queued. The dashboard will update when it is ready.",
            kind="export",
        )
    )
    db.session.commit()
    export_patient_treatments.delay(export_job.id)
    return success_response(export_job.to_dict(), "Export started", 202)


@bp.get("/exports")
@role_required("patient")
def export_status():
    rows = (
        ExportJob.query.filter_by(patient_id=g.current_user.id)
        .order_by(ExportJob.created_at.desc())
        .all()
    )
    return success_response([row.to_dict() for row in rows])


@bp.get("/exports/<int:export_job_id>/download")
@role_required("patient")
def download_export(export_job_id):
    export_job = ExportJob.query.filter_by(
        id=export_job_id,
        patient_id=g.current_user.id,
    ).first()
    if not export_job or not export_job.file_path:
        return error_response("Export not ready", 404)
    file_path = Path(export_job.file_path)
    if not file_path.exists():
        return error_response("Export file not found", 404)
    return send_file(file_path, as_attachment=True, download_name=export_job.file_name)
