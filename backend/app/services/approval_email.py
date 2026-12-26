import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.config import get_settings

logger = logging.getLogger(__name__)

TIMEOUT = 20
SUBJECT = "You're off the HireLoop waitlist"


def _message(to: str) -> EmailMessage:
    settings = get_settings()
    link = f"{settings.web_url.rstrip('/')}/signup"
    message = EmailMessage()
    message["Subject"] = SUBJECT
    message["From"] = formataddr((settings.smtp_sender_name, settings.smtp_admin_email))
    message["To"] = to
    message.set_content(
        "Your request to use HireLoop was approved.\n\n"
        f"Create your account with this email address:\n{link}\n"
    )
    message.add_alternative(
        "<p>Your request to use HireLoop was approved.</p>"
        f'<p><a href="{link}">Create your account</a> with this email address.</p>',
        subtype="html",
    )
    return message


def _send(to: str) -> None:
    settings = get_settings()
    context = ssl.create_default_context()
    secure = settings.smtp_port == 465
    server = (
        smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=TIMEOUT, context=context)
        if secure
        else smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=TIMEOUT)
    )
    with server as smtp:
        smtp.ehlo()
        if not secure and smtp.has_extn("starttls"):
            smtp.starttls(context=context)
            smtp.ehlo()
            secure = True
        if settings.smtp_user:
            if not secure:
                raise smtplib.SMTPException("the mail server offers no TLS, so the password was not sent")
            smtp.login(settings.smtp_user, settings.smtp_pass)
        smtp.send_message(_message(to))


async def send_approval_email(to: str) -> bool:
    if not get_settings().smtp_host:
        logger.info("Approval email skipped: SMTP_HOST is not set")
        return False
    try:
        await asyncio.to_thread(_send, to)
    except (smtplib.SMTPException, OSError, ValueError) as exc:
        logger.warning("Approval email failed: %s", type(exc).__name__)
        return False
    return True
