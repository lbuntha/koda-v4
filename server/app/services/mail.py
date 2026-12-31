"""Sending mail, behind one function and two drivers.

This is the service's first dependency on anything outside its own database, so
it goes in behind a seam rather than as a call to `smtplib` from a route. Two
consequences worth having:

* **Tests and local work need no mail server.** The `console` driver logs the
  message, so a developer clicks the reset link out of `make logs-api` and the
  whole flow is exercisable with nothing installed.
* **Moving to SES or Postmark later is a driver, not a refactor.** Nothing that
  calls `send()` knows or cares which one is running.

Written as plain text, sent as text *and* HTML. The text is the message — the
shipped wording or an operator's — and `email_html` dresses it into a clean
formatted copy (a button for the app, a short "Unsubscribe" instead of a long
address). Clients that read text only get the text.
"""

import asyncio
import logging
import smtplib
from email.message import EmailMessage

from app.services import email_html
from app.settings import settings

log = logging.getLogger("koda.mail")


def _compose(
    to: str, subject: str, body: str, headers: dict[str, str] | None = None, image: str | None = None
) -> EmailMessage:
    message = EmailMessage()
    message["From"] = settings().mail_from
    message["To"] = to
    message["Subject"] = subject
    # `List-Unsubscribe` and its one-click partner, for a notification email:
    # the button a mail client draws beside the sender is the unsubscribe
    # people actually use, and Gmail expects it on anything sent in bulk.
    for name, value in (headers or {}).items():
        message[name] = value
    message.set_content(body)
    # The formatted twin, made from the same text, for clients that show HTML;
    # the text above stays the fallback and the source of truth.
    message.add_alternative(email_html.render(body, subject, settings().app_base_url, image), subtype="html")
    return message


def _send_smtp(message: EmailMessage) -> None:
    """Blocking, and called in a thread — `smtplib` has no async form.

    STARTTLS on by default because that is what port 587 wants, and what Gmail
    requires. A local catcher like Mailpit takes neither TLS nor credentials, so
    both are conditional rather than assumed.
    """
    cfg = settings()
    with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=15) as smtp:
        if cfg.smtp_starttls:
            smtp.starttls()
        if cfg.smtp_user and cfg.smtp_password:
            smtp.login(cfg.smtp_user, cfg.smtp_password)
        smtp.send_message(message)


async def send(
    to: str, subject: str, body: str, headers: dict[str, str] | None = None, image: str | None = None
) -> bool:
    """Send one message. Returns whether it went.

    Never raises. A caller here is a route that must not tell the world whether
    an address exists, and one that would be turned into an error page by a mail
    server having a bad afternoon. A failure is logged and swallowed — the
    account is unchanged and the person can ask again.
    """
    cfg = settings()

    if cfg.mail_driver == "console":
        # The whole message, so a developer can read the link out of the log.
        log.info("mail (console driver)\nTo: %s\nSubject: %s\n\n%s", to, subject, body)
        return True

    try:
        await asyncio.to_thread(_send_smtp, _compose(to, subject, body, headers, image))
        return True
    except Exception:  # noqa: BLE001 — every failure here is the same failure
        log.exception("could not send mail to %s", to)
        return False
