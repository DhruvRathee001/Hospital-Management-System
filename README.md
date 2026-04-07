# Hospital Management System V2

Hospital Management System built for the IITM MAD2 project using `Flask`, `Vue`, `Bootstrap`, `SQLite`, `Redis`, and `Celery`.

## Stack
- Backend: `Flask`, `Flask-SQLAlchemy`, `PyJWT`
- Frontend: `Vue 3` served from `frontend/` as a lightweight SPA
- Styling: `Bootstrap 5`
- Database: `SQLite`, created programmatically
- Caching and jobs: `Redis`, `Celery`

## Project Structure
```text
hospital management/
├── frontend/
│   ├── index.html
│   └── src/
│       ├── app.js
│       └── components/
├── backend/
│   ├── app.py
│   ├── celery_worker.py
│   ├── requirements.txt
│   ├── hms/
│   │   ├── api/
│   │   ├── services/
│   │   ├── tasks/
│   │   ├── utils/
│   │   ├── models.py
│   │   ├── seed.py
│   │   └── config.py
│   └── tests/
└── README.md
```

## Quick Start
1. Create a virtual environment and activate it.
2. Install dependencies:
   ```powershell
   python -m pip install -r backend/requirements.txt
   ```
3. Copy `.env.example` to `.env` if you want to customize mail or schedule settings.
4. Fastest demo startup:
   ```powershell
   .\scripts\start-all.ps1
   ```
5. Open [http://127.0.0.1:5000](http://127.0.0.1:5000)

## Manual Startup
If you want to run each service separately:

1. Start Redis:
   ```powershell
   .\scripts\start-redis.ps1
   ```
2. Start Celery worker in a second PowerShell window:
   ```powershell
   .\scripts\start-celery-worker.ps1
   ```
3. Start Celery beat in a third PowerShell window:
   ```powershell
   .\scripts\start-celery-beat.ps1
   ```
4. Start Flask in a fourth PowerShell window:
   ```powershell
   .\scripts\start-flask.ps1
   ```
5. Open [http://127.0.0.1:5000](http://127.0.0.1:5000)

## Stop Everything
If you used the one-command startup:
```powershell
.\scripts\stop-all.ps1
```

## Celery Schedules
- Daily patient reminder email: every day at `08:00` IST
- Monthly doctor activity report email: `1st day of every month at 08:30` IST
- Patient CSV export: user-triggered async job from the patient dashboard

## Initial Bootstrap Credentials
- Admin: `admin / admin123`

On first run, the app bootstraps:
- 1 admin
- 4 departments

After first login:
- Admin can create doctor accounts from the Doctors tab
- Patients can register themselves from the login screen
- Doctors can then add availability and patients can start booking appointments

## Core Features
- JWT login with role-based access control
- Admin dashboard, doctor management, patient listing, appointment overview
- Doctor dashboard, next-7-day availability, appointment completion/cancellation, treatment notes
- Patient registration, doctor discovery, appointment booking/rescheduling/cancellation, treatment history
- Celery-backed CSV export flow for patient treatments
- Daily reminder emails for today's patient appointments
- Monthly doctor activity reports generated as HTML and sent via mail
- Admin dashboard buttons to manually trigger daily reminders and monthly reports for demo
- Redis-aware caching with expiry and in-memory fallback if Redis is not running

## Demo Flow In 5 Minutes
1. Login as admin and create one or more doctors, then show counts, doctor management, patient listing, and global appointments.
2. Register a patient account from the login screen and then log in as the patient to book an appointment.
3. Login as doctor and show today's appointments, edit availability, mark an appointment completed, and save treatment notes.
4. Login again as patient and show doctor directory, reschedule if needed, then trigger CSV export.
5. Open notifications and explain reminders/export alerts.
6. Show `backend/hms/tasks/` and `backend/hms/api/` during viva to explain jobs and controllers.

## Important Notes For Evaluation
- The SQLite database is created programmatically on first run.
- Admin is seeded programmatically; there is no admin registration.
- The frontend is intentionally organized by role so component flow is easy to explain.
- `backend/hms/tasks/` is the best place to show Celery usage in viva.
- `frontend/src/app.js` is the simplest frontend tweak point.
- `backend/hms/api/patient.py` is the simplest backend tweak point.

## Smoke Tests
Run:
```powershell
python -m unittest backend.tests.test_smoke
```

## API Areas
- `/api/auth/*`
- `/api/admin/*`
- `/api/doctor/*`
- `/api/patient/*`
- `/api/departments`
- `/api/doctors`
- `/api/health`

## Mail and Report Behavior
- If SMTP variables are configured, daily reminders, monthly reports, and export-ready alerts are sent by email.
- If SMTP is not configured, the generated HTML mail output is written to `backend/reports/`.

## Redis and Local Fallback
- Redis is the primary cache and Celery broker/backend for this project.
- If Redis is not available, cache falls back to in-memory.
- `CELERY_TASK_ALWAYS_EAGER=0` is the normal demo setting when Redis and worker/beat are running.
- Set `CELERY_TASK_ALWAYS_EAGER=1` only if you want a no-worker local fallback.
