import csv
from calendar import monthrange
from datetime import date, datetime, timedelta
from pathlib import Path

from ..extensions import db
from ..models import Appointment, ExportJob, Notification, User
from ..services.reporting import build_doctor_monthly_report
from ..utils.mail import send_email
from . import celery_app


def notify_admins(title, message, kind="admin-job"):
    admins = User.query.filter_by(role="admin", active=True).all()
    for admin in admins:
        db.session.add(
            Notification(
                user_id=admin.id,
                title=title,
                message=message,
                kind=kind,
            )
            )


def resolve_month_window(scope="previous"):
    today = date.today()
    if scope == "current":
        month_start = today.replace(day=1)
        month_end = today.replace(day=monthrange(today.year, today.month)[1])
        label = month_start.strftime("%B %Y")
        return month_start, month_end, label

    previous_month_last_day = today.replace(day=1) - timedelta(days=1)
    month_start = previous_month_last_day.replace(day=1)
    month_end = previous_month_last_day.replace(
        day=monthrange(previous_month_last_day.year, previous_month_last_day.month)[1]
    )
    label = month_start.strftime("%B %Y")
    return month_start, month_end, label


@celery_app.task(name="hms.tasks.jobs.send_daily_reminders")
def send_daily_reminders():
    today = date.today()
    appointments = Appointment.query.filter_by(
        appointment_date=today,
        status="Booked",
    ).all()

    for appointment in appointments:
        html = f"""
        <h2>Hospital Visit Reminder</h2>
        <p>Dear {appointment.patient.full_name},</p>
        <p>This is a reminder that you have an appointment scheduled for today.</p>
        <ul>
          <li>Doctor: {appointment.doctor.full_name}</li>
          <li>Date: {today.isoformat()}</li>
          <li>Time: {appointment.appointment_time.strftime('%H:%M')}</li>
          <li>Department: {appointment.doctor.doctor_profile.department.name if appointment.doctor.doctor_profile else 'General'}</li>
        </ul>
        <p>Please arrive a little early for a smooth check-in.</p>
        """
        email_output = send_email(
            appointment.patient.email,
            "Hospital Appointment Reminder",
            html,
        )
        db.session.add(
            Notification(
                user_id=appointment.patient_id,
                title="Hospital Visit Reminder",
                message=(
                    f"Reminder: your appointment with {appointment.doctor.full_name} is at "
                    f"{appointment.appointment_time.strftime('%H:%M')} on {today.isoformat()}. "
                    f"Mail output: {email_output}"
                ),
                kind="reminder",
            )
        )
    notify_admins(
        "Daily Reminders Completed",
        f"Daily reminder job finished. Sent reminders for {len(appointments)} appointment(s) scheduled on {today.isoformat()}.",
    )
    db.session.commit()
    return {"count": len(appointments), "date": today.isoformat()}


@celery_app.task(name="hms.tasks.jobs.send_monthly_reports")
def send_monthly_reports(scope="previous"):
    month_start, month_end, month_label = resolve_month_window(scope)
    doctors = User.query.filter_by(role="doctor", active=True).all()

    sent = []
    for doctor in doctors:
        report = build_doctor_monthly_report(doctor, month_start, month_end)
        html_rows = "".join(
            (
                f"<tr><td>{row['date']}</td><td>{row['time']}</td><td>{row['patient']}</td>"
                f"<td>{row['status']}</td><td>{row['diagnosis']}</td><td>{row['prescription']}</td></tr>"
            )
            for row in report["rows"]
        )
        html = f"""
        <h1>Monthly Activity Report</h1>
        <p>Reporting Period: {month_label}</p>
        <p>Doctor: {report['doctor_name']}</p>
        <p>Total Appointments: {report['totals']['appointments']}</p>
        <p>Completed: {report['totals']['completed']}</p>
        <p>Cancelled: {report['totals']['cancelled']}</p>
        <table border="1" cellpadding="6" cellspacing="0">
            <tr>
                <th>Date</th><th>Time</th><th>Patient</th><th>Status</th>
                <th>Diagnosis</th><th>Prescription</th>
            </tr>
            {html_rows}
        </table>
        """
        sent.append(
            {
                "doctor": doctor.full_name,
                "output": send_email(
                    doctor.email,
                    f"Monthly Doctor Activity Report - {month_label}",
                    html,
                ),
            }
        )
    notify_admins(
        "Monthly Reports Completed",
        f"Monthly doctor report job finished. Generated {len(sent)} report(s) for {month_label}.",
    )
    for item in sent:
        doctor = User.query.filter_by(full_name=item["doctor"], role="doctor").first()
        if doctor:
            db.session.add(
                Notification(
                    user_id=doctor.id,
                    title="Monthly Activity Report Sent",
                    message=f"Your monthly activity report for {month_label} was generated. Output: {item['output']}",
                    kind="report",
                )
            )
    db.session.commit()
    return sent


@celery_app.task(name="hms.tasks.jobs.export_patient_treatments")
def export_patient_treatments(export_job_id):
    export_job = db.session.get(ExportJob, export_job_id)
    if not export_job:
        return {"error": "job_not_found"}

    export_job.status = "Processing"
    db.session.commit()

    patient = export_job.patient
    exports_dir = Path(celery_app.conf.get("exports_dir"))
    exports_dir.mkdir(parents=True, exist_ok=True)
    file_name = f"patient_{patient.id}_treatments_{export_job.id}.csv"
    file_path = exports_dir / file_name

    appointments = (
        Appointment.query.filter_by(patient_id=patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    with file_path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(
            [
                "patient_id",
                "username",
                "consulting_doctor",
                "appointment_date",
                "appointment_time",
                "status",
                "diagnosis",
                "prescription",
                "notes",
                "follow_up_date",
            ]
        )
        for appointment in appointments:
            treatment = appointment.treatment
            writer.writerow(
                [
                    patient.id,
                    patient.username,
                    appointment.doctor.full_name,
                    appointment.appointment_date.isoformat(),
                    appointment.appointment_time.strftime("%H:%M"),
                    appointment.status,
                    treatment.diagnosis if treatment else "",
                    treatment.prescription if treatment else "",
                    treatment.notes if treatment else "",
                    treatment.follow_up_date.isoformat() if treatment and treatment.follow_up_date else "",
                ]
            )

    export_job.status = "Completed"
    export_job.file_name = file_name
    export_job.file_path = str(file_path)
    export_job.completed_at = datetime.utcnow()
    email_output = send_email(
        patient.email,
        "Treatment Export Ready",
        f"""
        <h2>Treatment Export Ready</h2>
        <p>Dear {patient.full_name},</p>
        <p>Your treatment export has been generated successfully.</p>
        <p>File: {file_name}</p>
        <p>You can now download it from the patient dashboard.</p>
        """,
    )
    db.session.add(
        Notification(
            user_id=patient.id,
            title="Treatment Export Ready",
            message=f"Your CSV export is ready to download from the dashboard. Mail output: {email_output}",
            kind="export",
        )
    )
    db.session.commit()
    return {"export_job_id": export_job.id, "file_name": file_name}
