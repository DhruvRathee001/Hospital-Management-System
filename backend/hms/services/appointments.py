from datetime import date, datetime, timedelta

from ..models import Appointment, DoctorAvailability


def parse_date(value):
    return datetime.strptime(value, "%Y-%m-%d").date()


def parse_time(value):
    return datetime.strptime(value, "%H:%M").time()


def doctor_has_conflict(doctor_id, appointment_date, appointment_time, exclude_id=None):
    query = Appointment.query.filter_by(
        doctor_id=doctor_id,
        appointment_date=appointment_date,
        appointment_time=appointment_time,
        status="Booked",
    )
    if exclude_id:
        query = query.filter(Appointment.id != exclude_id)
    return query.first() is not None


def doctor_is_available(doctor_id, appointment_date, appointment_time):
    availability = DoctorAvailability.query.filter_by(
        doctor_id=doctor_id,
        available_date=appointment_date,
    ).all()
    for slot in availability:
        if slot.start_time <= appointment_time < slot.end_time:
            return True
    return False


def next_seven_dates():
    today = date.today()
    return [today + timedelta(days=index) for index in range(7)]
