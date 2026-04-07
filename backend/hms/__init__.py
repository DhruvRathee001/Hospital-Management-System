from pathlib import Path

from flask import Flask, abort, send_from_directory

from .api import register_blueprints
from .config import Config
from .extensions import cache_service, db
from .seed import seed_database
from .tasks import init_celery


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)

    Path(app.config["REPORTS_DIR"]).mkdir(parents=True, exist_ok=True)
    Path(app.config["EXPORTS_DIR"]).mkdir(parents=True, exist_ok=True)

    db.init_app(app)
    cache_service.init_app(app)

    register_blueprints(app)
    init_celery(app)

    frontend_dir = Path(__file__).resolve().parent.parent.parent / "frontend"

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path):
        if path.startswith("api"):
            abort(404)
        target = frontend_dir / path
        if path and target.exists():
            return send_from_directory(frontend_dir, path)
        return send_from_directory(frontend_dir, "index.html")

    with app.app_context():
        database_uri = app.config["SQLALCHEMY_DATABASE_URI"]
        if app.config.get("TESTING"):
            db.create_all()
            seed_database()
        elif database_uri.startswith("sqlite:///"):
            db_path = Path(database_uri.replace("sqlite:///", "", 1))
            if not db_path.exists():
                db.create_all()
                seed_database()
        else:
            db.create_all()
            seed_database()

    return app
