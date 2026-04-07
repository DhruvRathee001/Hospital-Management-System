from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
import smtplib

from flask import current_app


def send_email(recipient, subject, html_body):
    reports_dir = Path(current_app.config["REPORTS_DIR"])
    reports_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    safe_recipient = recipient.replace("@", "_at_").replace(".", "_")
    output_file = reports_dir / f"{timestamp}_{safe_recipient}.html"
    output_file.write_text(html_body, encoding="utf-8")

    if current_app.config["SMTP_HOST"] and current_app.config["SMTP_USERNAME"]:
        message = MIMEMultipart("alternative")
        message["Subject"] = subject
        message["From"] = current_app.config["MAIL_SENDER"]
        message["To"] = recipient
        message.attach(MIMEText(html_body, "html"))

        try:
            with smtplib.SMTP(
                current_app.config["SMTP_HOST"],
                current_app.config["SMTP_PORT"],
            ) as server:
                if current_app.config["SMTP_USE_TLS"]:
                    server.starttls()
                server.login(
                    current_app.config["SMTP_USERNAME"],
                    current_app.config["SMTP_PASSWORD"],
                )
                server.sendmail(
                    current_app.config["MAIL_SENDER"],
                    [recipient],
                    message.as_string(),
                )
        except smtplib.SMTPException as exc:
            current_app.logger.warning(
                "SMTP delivery failed for %s (%s). Falling back to saved HTML file: %s",
                recipient,
                exc,
                output_file,
            )
        return str(output_file)

    return str(output_file)
