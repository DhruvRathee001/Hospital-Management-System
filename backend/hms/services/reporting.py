from collections import defaultdict

from ..models import Appointment


def build_doctor_monthly_report(doctor, month_start, month_end):
    appointments = (
        Appointment.query.filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date >= month_start,
            Appointment.appointment_date <= month_end,
        )
        .order_by(Appointment.appointment_date.asc(), Appointment.appointment_time.asc())
        .all()
    )

    totals = defaultdict(int)
    rows = []
    for appointment in appointments:
        totals[appointment.status] += 1
        rows.append(
            {
                "date": appointment.appointment_date.isoformat(),
                "time": appointment.appointment_time.strftime("%H:%M"),
                "patient": appointment.patient.full_name,
                "status": appointment.status,
                "diagnosis": appointment.treatment.diagnosis if appointment.treatment else "-",
                "prescription": appointment.treatment.prescription if appointment.treatment else "-",
            }
        )

    return {
        "doctor_name": doctor.full_name,
        "rows": rows,
        "totals": {
            "appointments": len(appointments),
            "booked": totals["Booked"],
            "completed": totals["Completed"],
            "cancelled": totals["Cancelled"],
        },
    }
