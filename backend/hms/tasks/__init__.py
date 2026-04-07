from celery import Celery
from celery.schedules import crontab


celery_app = Celery("hms")


def init_celery(app):
    celery_app.conf.update(
        broker_url=app.config["CELERY_BROKER_URL"],
        result_backend=app.config["CELERY_RESULT_BACKEND"],
        task_always_eager=app.config["CELERY_TASK_ALWAYS_EAGER"],
        timezone=app.config["CELERY_TIMEZONE"],
        enable_utc=False,
        imports=("backend.hms.tasks.jobs",),
        exports_dir=str(app.config["EXPORTS_DIR"]),
        beat_schedule={
            "daily-patient-reminders": {
                "task": "hms.tasks.jobs.send_daily_reminders",
                "schedule": crontab(hour=app.config["DAILY_REMINDER_HOUR"], minute=0),
            },
            "monthly-doctor-reports": {
                "task": "hms.tasks.jobs.send_monthly_reports",
                "schedule": crontab(
                    day_of_month=1,
                    hour=app.config["MONTHLY_REPORT_HOUR"],
                    minute=app.config["MONTHLY_REPORT_MINUTE"],
                ),
            },
        },
    )

    class FlaskTask(celery_app.Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():
                return self.run(*args, **kwargs)

    celery_app.Task = FlaskTask
