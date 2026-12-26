import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.config import get_settings

logger = logging.getLogger(__name__)

TIMEOUT = 20

def _message(to: str, subject: str, text: str, action: str, path: str) -> EmailMessage:
    settings = get_settings()
    link = f"{settings.web_url.rstrip('/')}{path}"
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = formataddr((settings.smtp_sender_name, settings.smtp_admin_email))
    message["To"] = to
    message.set_content(f"{text}\n\n{action}:\n{link}\n")
    message.add_alternative(f'<p>{text}</p><p><a href="{link}">{action}</a></p>', subtype="html")
    return message


def _deliver(message: EmailMessage) -> None:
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
        smtp.send_message(message)


async def send_approval_email(to: str) -> bool:
    return await _send(
        to,
        "You're off the HireLoop waitlist",
        "Your request to use HireLoop was approved. Create your account with this email address.",
        "Create your account",
        "/signup",
    )


async def send_confirm_email(to: str, token: str) -> bool:
    return await _send(
        to,
        "Confirm your place on the HireLoop waitlist",
        "Someone asked to join the HireLoop waitlist with this email address. If it wasn't you, ignore this email.",
        "Join the waitlist",
        f"/waitlist?token={token}",
    )


async def _send(to: str, subject: str, text: str, action: str, path: str) -> bool:
    if not get_settings().smtp_host:
        logger.info("Waitlist email skipped: SMTP_HOST is not set")
        return False
    try:
        await asyncio.to_thread(_deliver, _message(to, subject, text, action, path))
    except (smtplib.SMTPException, OSError, ValueError) as exc:
        logger.warning("Waitlist email failed: %s", type(exc).__name__)
        return False
    return True
