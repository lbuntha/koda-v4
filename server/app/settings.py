"""Configuration, read once from the environment.

Everything the service needs to run is here and nowhere else: no module reads
`os.environ` on its own, so "what does this deployment need?" has one answer.
"""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db: str = "koda_v4"

    #: Runtime book recordings. Development uses the folder; production sets a
    #: GCS bucket because a Cloud Run instance's own disk disappears with it.
    library_audio_dir: str = "data/library-audio"
    library_audio_bucket: str | None = None
    #: Children's finished Trace paintings: this folder in development; in
    #: production the bucket above, under a `trace-paintings/` prefix.
    trace_paintings_dir: str = "data/trace-paintings"
    #: Learning music the owner uploads: this folder, or the bucket under `learning-music/`.
    learning_music_dir: str = "data/learning-music"
    #: The folders above are a volume that outlives the container. True on
    #: a single server (`deploy/vps`), where one disk is every instance's disk
    #: and the bucket has no job left to do. Cloud Run never sets it.
    data_dirs_persist: bool = False

    # Dev default so `make dev-local` works out of the box. Production supplies
    # a real one; `main.py` refuses to start with this value outside dev.
    jwt_secret: str = "dev-only-change-me-not-a-real-secret-32b"
    jwt_algorithm: str = "HS256"
    access_ttl_minutes: int = 15
    refresh_ttl_days: int = 60

    #: How long a *spent* refresh token keeps working after it was rotated.
    #:
    #: Rotation makes the presented token die as the replacement is written,
    #: which is right until the reply never arrives. On an unstable connection
    #: that is common: the request lands, the row rotates, the response is lost
    #: to a dropped link or a client-side deadline — and the device is left
    #: holding a token the server has already retired. Every later refresh is
    #: then a 401, and the child is thrown back to the sign-in screen for
    #: nothing worse than bad reception. Koda is used where the internet is
    #: unreliable, so this is not an edge case.
    #:
    #: A spent token stays usable for this long *or until its replacement is
    #: presented*, whichever comes first — proof the device received the new
    #: one is what actually retires the old one, and the clock is only the
    #: backstop for a device that never comes back.
    refresh_grace_hours: int = 24

    #: Password registrations may be held until their mailbox is proved. Off
    #: by default so a deployment without outbound mail cannot create accounts
    #: whose activation link it has no way to deliver.
    require_email_verification: bool = False
    email_verification_ttl_hours: int = 24

    #: Public OAuth client id for Google Identity Services. The browser and
    #: this API receive the same value: the browser asks Google for an ID token,
    #: and the API uses the id as the token's required audience. There is no
    #: client secret in this flow.
    google_client_id: str | None = None

    #: Shared with the tutor server (`server.ts`), and with nothing else.
    #:
    #: A family's Gemini key has to reach whatever calls Gemini, and that is not
    #: the browser — so the one endpoint that hands the key out asks for this on
    #: top of the caller's own token. Unset means the endpoint is off: a
    #: deployment that has not configured the tutor server cannot leak through
    #: an endpoint it never meant to expose.
    tutor_service_token: str | None = None

    #: Encrypts the AI keys people save for themselves (Settings → My AI keys).
    #: Any long random string; changing it makes every saved personal key
    #: unreadable, and people add theirs again. Unset outside development means
    #: personal keys cannot be saved — never stored in the clear.
    ai_keys_secret: str | None = None

    #: Server-only encryption secret for stored PayWay merchant credentials.
    payway_credentials_secret: SecretStr | None = None

    #: Where mail goes. `console` logs it and sends nothing, which is what local
    #: work and the test suite want; `smtp` is a real server — Mailpit next door
    #: in compose, or Gmail with an app password.
    mail_driver: Literal["console", "smtp"] = "console"
    smtp_host: str = "mailpit"
    smtp_port: int = 1025
    smtp_user: str | None = None
    smtp_password: str | None = None
    #: Port 587 wants STARTTLS and Gmail requires it; a local catcher takes none.
    smtp_starttls: bool = False
    mail_from: str = "Koda <no-reply@koda.local>"

    #: What a link in an email points at.
    #:
    #: Has to be configuration rather than a constant: the same code sends a
    #: reset link to `localhost:3001` on a laptop and to a real domain in
    #: production, and a hardcoded host is a reset nobody outside dev can use.
    app_base_url: str = "http://localhost:3001"

    #: How notifications leave. `console` logs the message and sends nothing,
    #: which is what local work and the test suite want; `fcm` is Firebase Cloud
    #: Messaging, authenticated as the Cloud Run service account.
    push_driver: Literal["console", "fcm"] = "console"

    #: The Firebase project that owns the Web Push certificate and the tokens.
    #: There is no credential beside it: on Cloud Run the runtime service
    #: account *is* the credential, so a deployment configures an id and grants
    #: a role, and no key file exists to leak.
    firebase_project_id: str | None = None

    #: Who may call `/v1/tasks/*`, and what their token must have been made for.
    #:
    #: Both, or neither. `/v1/tasks/*` is the only prefix no browser calls — a
    #: weekly summary has nobody to open a page — so it is reached by Cloud
    #: Scheduler holding an OIDC token, and both halves of "is this the
    #: scheduler?" have to be checked: the audience proves the token was minted
    #: for this deployment, the email proves it was minted by the account we
    #: named. Either alone lets in anything that can reach the service.
    #:
    #: Unset **refuses every task call** outside development, in the shape
    #: `main.py` already uses for the development JWT secret. A deployment with
    #: no scheduler has no jobs to lose.
    push_task_audience: str | None = None
    push_task_service_account: str | None = None
    #: The same door for a deployment with no Google scheduler: a cron beside
    #: the service sends `Bearer <task_token>`. A long random string, held by
    #: the API and its cron and nothing else. Unset, only OIDC is accepted.
    task_token: str | None = None

    online_presence_enabled: bool = False
    city_presence_enabled: bool = False
    city_presence_demo_pair: str = ""
    city_presence_ttl_seconds: int = Field(default=60, ge=2, le=300)

    cors_origins: list[str] = ["http://localhost:3001", "http://localhost:3002"]
    environment: str = "development"

    @property
    def is_dev(self) -> bool:
        return self.environment == "development"


@lru_cache
def settings() -> Settings:
    return Settings()
