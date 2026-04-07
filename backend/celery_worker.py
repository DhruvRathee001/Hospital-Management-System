try:
    from hms import create_app
    from hms.tasks import celery_app, init_celery
except ModuleNotFoundError:
    from backend.hms import create_app
    from backend.hms.tasks import celery_app, init_celery


flask_app = create_app()
init_celery(flask_app)
celery = celery_app
