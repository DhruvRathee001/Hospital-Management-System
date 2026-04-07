from .extensions import db
from .models import Department, User


def _demo_email(username):
    return f"vk018sonipatiya+{username}@gmail.com"


def _create_user(username, email, full_name, password, role, contact_number):
    user = User(
        username=username,
        email=email,
        full_name=full_name,
        role=role,
        contact_number=contact_number,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    return user


def seed_database():
    if not Department.query.first():
        db.session.add_all(
            [
                Department(name="Cardiology", description="Heart and vascular care."),
                Department(name="Neurology", description="Brain and nervous system care."),
                Department(name="Orthopedics", description="Bone and joint care."),
                Department(name="Pediatrics", description="Healthcare for children."),
            ]
        )

    admin = User.query.filter_by(role="admin").first()
    if not admin:
        _create_user(
            username="admin",
            email=_demo_email("admin"),
            full_name="System Admin",
            password="admin123",
            role="admin",
            contact_number="9000000000",
        )

    db.session.commit()
