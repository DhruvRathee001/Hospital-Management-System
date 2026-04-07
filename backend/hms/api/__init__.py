from .admin import bp as admin_bp
from .auth import bp as auth_bp
from .common import bp as common_bp
from .doctor import bp as doctor_bp
from .patient import bp as patient_bp


def register_blueprints(app):
    app.register_blueprint(common_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(doctor_bp)
    app.register_blueprint(patient_bp)
