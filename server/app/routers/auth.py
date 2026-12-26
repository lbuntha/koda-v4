"""Signing in: people by password, child devices by refresh token.

A child never appears here — they arrive with a join code (P2), which mints the
same device row this module does.
"""

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from fastapi.concurrency import run_in_threadpool
from fastapi.security import OAuth2PasswordRequestForm

from app import notify_i18n
from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import BadRequest, Conflict, Forbidden, NotFound, Unauthorized
from app.models.auth import (
    AvatarIn,
    AvatarOut,
    EmailConfirmed,
    EmailVerificationIn,
    EmailVerificationPending,
    EmailVerificationResendIn,
    ForgotIn,
    GoogleAuthIn,
    JoinIn,
    LoginIn,
    MeOut,
    PasswordChangeIn,
    PasswordChangeOut,
    Principal,
    ProfileIn,
    RefreshIn,
    ResetIn,
    SignupIn,
    SwitchIn,
    TokenPair,
    ViewIn,
)
from app.models.common import now
from app.repos import devices, families, learners, memberships, platform_roles, users
from app.repos import system as system_repo
from app.security import passwords, tokens
from app.security import policy as rbac
from app.security.rate_limit import (
    FORGOT_PER_ACCOUNT,
    FORGOT_PER_IP,
    JOIN_CODE_PER_IP,
    JOIN_CODE_PER_VALUE,
    LOGIN_PER_ACCOUNT,
    LOGIN_PER_IP,
    SIGNUP_PER_IP,
    VERIFY_RESEND_PER_ACCOUNT,
    VERIFY_RESEND_PER_IP,
    VERIFY_TOKEN_PER_IP,
    limiter,
)
from app.services import google_identity, mail, push
from app.services.codes import hash_code
from app.settings import settings

# Deliberately *not* guarded as a whole: signup, login and refresh are how a
# caller gets a token in the first place. The two routes that need one say so
# individually, which is the only place in the service that happens.
router = APIRouter(prefix="/auth", tags=["auth"])

CanSwitchLearner = Annotated[Principal, Depends(require("learner:read"))]


async def _issue(db, family_id: str | None, role: str, *, user_id=None, learner_id=None,
                 device_name="This device", device_id=None, platform_role="none",
                 extra=None, denied=None, install_id=None, spent_hash=None) -> TokenPair:
    refresh, refresh_hash = tokens.new_refresh_token()

    # Signing in again on a machine that has signed in before rotates the row it
    # already has. Without this every sign-in wrote another one, so a device list
    # showed one laptop a dozen times and the tablet somebody actually lost could
    # not be picked out of it.
    if device_id is None and install_id:
        existing = await devices.live_install(
            db, install_id, user_id=user_id, learner_id=learner_id
        )
        if existing:
            device_id = existing["_id"]

    if device_id is None:
        device = await devices.register(
            db,
            family_id=family_id,
            name=device_name,
            kind="user" if user_id else "child",
            refresh_hash=refresh_hash,
            user_id=user_id,
            learner_id=learner_id,
            install_id=install_id,
        )
        device_id = device["_id"]
        # A *new* row, not a rotation: this is a machine the family has not
        # signed in from before, which is the one thing about a sign-in worth
        # telling somebody. Signing in again on a tablet they use every day is
        # not news, and a notification for it would teach a parent to ignore
        # the ones that matter.
        #
        # Awaited rather than handed to a background task: on the console driver
        # it is a log line, and the sign-in it sits inside already spends far
        # longer hashing a password. If the real driver ever makes a login feel
        # slow, this is the call that moves to `BackgroundTasks` at the route.
        # …but not the first one. Creating an account and being told that a new
        # device just signed in is Koda reporting the thing the person is doing
        # as it happens: they know, they are holding it, and there is nobody
        # else on the account to tell. Now that the notice is also *recorded*,
        # it would be the first thing in an empty list, which is a worse start
        # than an empty one.
        others = await db.devices.count_documents(
            {"familyId": family_id, "revokedAt": None, "_id": {"$ne": device_id}}
        ) if family_id else 0

        if family_id and others:
            kind, values = "device.new_signin", {"device": device_name}
            if learner_id:
                # A child's device joining with a code is its own notice: which
                # child, on what — what a parent who handed out the code checks.
                learner = await learners.by_id(db, learner_id, family_id)
                kind = "family.child_device_joined"
                values = {
                    "device": device_name,
                    "learner": (learner or {}).get("displayName")
                    or notify_i18n.phrase(await notify_i18n.language_of_family(db, family_id), "yourChildLower"),
                }
            title, body = await push.wording(db, kind, values, family_id=family_id)
            await push.send(
                db,
                to=push.Recipient(family_id=family_id, exclude_device_id=device_id),
                kind=kind,
                title=title,
                body=body,
                # The device list, once the app can be opened at a screen. It is
                # a tab in state today, so every deep link lands on the default
                # one — the client half of that is the notifications phase.
                path="/",
            )
            # And by email, to every adult with a verified address — including
            # the one signing in, which is what a sign-in notice is for.
            from app.services import email_notify

            await email_notify.send(db, kind=kind, values=values, family_id=family_id)
    else:
        # `spent_hash` is set only by /auth/refresh — the one caller that is
        # spending a token rather than minting a session. See devices.rotate.
        await devices.rotate(db, device_id, refresh_hash, spent_hash)
        if spent_hash is None:
            # A fresh session on a reused row: the row must name the family this
            # session is for, or the next refresh restores the one before it.
            await devices.set_family(db, device_id, family_id)

    permissions = rbac.effective_permissions(role, extra, denied) if family_id else set()
    # Platform roles belong to staff accounts. A family member may have a
    # stale or administrative platformRole field, but signing in through a
    # family must never turn that into deployment-wide access.
    if family_id is None:
        permissions |= await platform_roles.permissions_for(db, platform_role)
    permissions = sorted(permissions)

    principal = Principal(
        subject_id=user_id or device_id,
        kind="user" if user_id else "device",
        family_id=family_id,
        role=role,
        learner_id=learner_id,
        device_id=device_id,
        platform_role=platform_role,
        permissions=permissions,
    )
    access, expires_in = tokens.issue_access(principal)
    return TokenPair(
        accessToken=access,
        refreshToken=refresh,
        expiresIn=expires_in,
        deviceId=device_id,
        familyId=family_id,
        role=role,
        platformRole=platform_role,
        permissions=permissions,
    )


async def _learner_for_student(db, family_id: str, email: str) -> str | None:
    """The learner a student *is* — found, or made if their account predates it.

    Signing up as a student creates the row; signing in never looked for it, so
    every session after the first carried no `learnerId` at all. Everything
    learner-scoped then had nowhere to go: the daily goal, `childSettings`, the
    profile, the settings a student sets for themselves.

    Healed here rather than by a migration, for the reason plan features are:
    an account made before the row existed fixes itself the next time its owner
    signs in, and a deployment needs no database edit.
    """
    rows = await learners.for_family(db, family_id)
    if rows:
        return rows[0]["_id"]
    created = await learners.create(db, family_id, _name_from_email(email))
    return created["_id"]


async def _issue_for_user(db, user: dict, *, device_name: str, install_id: str | None,
                          device_id: str | None = None, view: str | None = None) -> TokenPair:
    """Turn an authenticated user into the same Koda session, however they signed in.

    Family membership wins unless `view` asks for the staff side: a parent the
    platform made an admin still lands in their family, and reaches the admin
    menu through /auth/view.
    """
    rows = await memberships.for_user(db, user["_id"])
    platform_role = user.get("platformRole", "none")

    if rows and view != "admin":
        membership = rows[0]
        # A student is their own learner, and the session has to say so.
        learner_id = (
            await _learner_for_student(db, membership["familyId"], user.get("email") or "")
            if membership["role"] == "student"
            else None
        )
        return await _issue(
            db,
            membership["familyId"],
            membership["role"],
            user_id=user["_id"],
            learner_id=learner_id,
            device_name=device_name,
            install_id=install_id,
            device_id=device_id,
            platform_role=platform_role,
            extra=membership.get("extraPermissions"),
            denied=membership.get("deniedPermissions"),
        )

    if platform_role != "none":
        return await _issue(
            db,
            None,
            platform_role,
            user_id=user["_id"],
            device_name=device_name,
            install_id=install_id,
            device_id=device_id,
            platform_role=platform_role,
        )

    raise Unauthorized("That account is not part of a family yet.", "no_family")


async def _views_for(db, user: dict | None) -> list[str]:
    """The sides of this account its owner may work in."""
    if not user or user.get("status", "active") == "suspended":
        return []
    views = []
    if await memberships.for_user(db, user["_id"]):
        views.append("family")
    if user.get("platformRole", "none") != "none":
        views.append("admin")
    return views


@router.post("/view", dependencies=[AUTHENTICATED])
async def switch_view(body: ViewIn, p: CurrentPrincipal, db: Db) -> TokenPair:
    """Move this session between the person's family and their staff role.

    The same device row is rotated rather than a new one written, so the device
    list keeps one entry and signing out ends whichever view is open. Staff
    permissions only ever ride on a session with no family, so the two never mix.
    """
    user = await users.by_id(db, p.subject_id) if p.kind == "user" else None
    if not user or body.view not in await _views_for(db, user):
        raise Forbidden("This account cannot open that view.", "view_unavailable")
    return await _issue_for_user(db, user, device_name="This device", install_id=None,
                                 device_id=p.device_id, view=body.view)


async def _send_verification(db, user: dict) -> bool:
    """Replace the outstanding token and send its one-time link."""
    cfg = settings()
    raw, hashed = tokens.new_refresh_token()
    expires = now() + timedelta(hours=cfg.email_verification_ttl_hours)
    await users.set_verification_token(db, user["_id"], hashed, expires)
    link = f"{cfg.app_base_url}/verify-email?token={raw}"
    return await mail.send(
        user["email"],
        "Verify your Koda email",
        (
            "Welcome to Koda. Confirm that this email belongs to you by opening "
            f"this link:\n\n{link}\n\n"
            f"The link works once and expires in {cfg.email_verification_ttl_hours} hours.\n\n"
            "If you did not create this account, you can ignore this message."
        ),
    )


#: The youngest age that may have its own account. Younger children are added
#: by a parent and sign in with a child code, never with an email.
MIN_ACCOUNT_AGE = 15


def _check_age(year: int | None, confirmed: bool) -> int | None:
    """Someone creating an account is 15 or older: by their birth year, or by saying so."""
    if year is None:
        if confirmed:
            return None
        raise BadRequest("Choose the year you were born.", "birth_year_required")
    if now().year - year < MIN_ACCOUNT_AGE:
        raise BadRequest(
            "Koda accounts are for people 15 and older. "
            "Ask a parent to add you; you will sign in with a child code.",
            "too_young",
        )
    return year


async def _may_confirm_later(db) -> bool:
    """Whether an account may be used before its email is confirmed."""
    return await system_repo.value_of(db, "account.confirmEmailLater", True)


def _is_unconfirmed(user: dict) -> bool:
    """Missing means an account older than confirmation, which stays valid."""
    return "emailVerifiedAt" in user and user["emailVerifiedAt"] is None


def _is_unproved(user: dict) -> bool:
    """Nobody has shown this address is theirs, however old the account is.

    The rule the mailer keeps (`email_notify.send`): an older account may sign
    in, but gets no email until its address is confirmed, so it has to be told.
    """
    return user.get("emailVerifiedAt") is None


def _account_facts(birth_year: int | None, country: str | None) -> dict:
    """What sign-up learned about the person, without writing blanks."""
    return {k: v for k, v in {"birthYear": birth_year, "country": country}.items() if v is not None}


def _name_from_email(email: str) -> str:
    """Something to call a student until they rename themselves.

    The local part, tidied: "alex.rivera@example.com" becomes "Alex Rivera".
    Not clever, and it does not need to be — it is a placeholder on a profile
    the person owns and can edit from the moment they arrive.
    """
    local = email.split("@")[0]
    words = [w for w in local.replace(".", " ").replace("_", " ").replace("-", " ").split() if w]
    return " ".join(w.capitalize() for w in words)[:80] or "Me"


def _caller(request: Request) -> str:
    """Who to count against. Behind a proxy this is the proxy unless it
    forwards — so the header is read, and the socket is the fallback."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/join")
async def join(body: JoinIn, db: Db, request: Request) -> TokenPair:
    normalized = body.code.strip().upper()
    await limiter.hit(db, "join:ip", _caller(request), JOIN_CODE_PER_IP)
    await limiter.hit(db, "join:code", hash_code(normalized), JOIN_CODE_PER_VALUE)
    learner = await learners.claim_code(db, hash_code(normalized), now())
    if not learner:
        raise Unauthorized("That child code is invalid or has expired.", "join_code_invalid")
    return await _issue(
        db,
        learner["familyId"],
        "child",
        learner_id=learner["_id"],
        device_name=body.device_name,
        install_id=body.install_id,
    )


@router.post("/switch/{learner_id}")
async def switch_to_learner(
    learner_id: str, db: Db, p: CanSwitchLearner, body: SwitchIn | None = None
) -> TokenPair:
    if p.family_id is None:
        # Staff. No family to switch inside, and inventing one here is how a
        # support account starts holding a child's session.
        raise Forbidden("Only a family account can switch to a child.", "child_switch_forbidden")

    if p.learner_id and p.role != "child":
        # A `child` session is a device a grown-up set up and handed over — the
        # family tablet — and on that tablet reaching a sibling is the whole
        # point: two children take turns, and the one holding it cannot ask an
        # adult to re-authorise every turn. Refusing this is what stranded them.
        # When the token a sibling saved had aged out, the client had no way to
        # mint another and dropped the account instead, so a child tapping their
        # brother's face signed the tablet out and needed a parent to undo it.
        #
        # A `student` is the opposite case wearing the same learner id: their
        # own sign-in, on their own phone, and their sibling's record is not
        # theirs to open. That one stays refused.
        raise Forbidden(
            "This account cannot open another learner.", "child_switch_forbidden"
        )

    learner = await learners.by_id(db, learner_id, p.family_id)
    if not learner:
        raise NotFound("No such child.")
    # The install matters here as much as it does at sign-in, and for longer:
    # a parent opening their child on the family tablet does this every day, so
    # a switch that identified nothing wrote a fresh "This device" row every
    # time — the single largest source of the rows this list drowned in.
    body = body or SwitchIn()
    return await _issue(
        db,
        p.family_id,
        "child",
        learner_id=learner_id,
        device_name=body.device_name,
        install_id=body.install_id,
    )


@router.post("/signup", status_code=status.HTTP_201_CREATED)
async def signup(
    body: SignupIn, db: Db, request: Request
) -> TokenPair | EmailVerificationPending:
    await limiter.hit(db, "signup:ip", _caller(request), SIGNUP_PER_IP)

    # The deployment's own switch, not a family's. Checked before the email is
    # even looked up, so a closed deployment does not confirm which addresses
    # already have accounts.
    if not await system_repo.value_of(db, "account.signupOpen", True):
        raise Forbidden("This deployment is not accepting new accounts.", "signup_closed")

    birth_year = _check_age(body.birth_year, body.age_confirmed)

    if await users.by_email(db, body.email):
        raise Conflict("That email already has an account. Sign in instead.", "email_taken")

    verification_required = settings().require_email_verification
    user = await users.create(
        db,
        body.email,
        passwords.hash_password(body.password),
        # A student's account is named the way their learner row is, from the
        # local part of the address. Without it the only name anything had was
        # the role, so the account menu called them "Student" — the word, where
        # a person's name goes. A parent is left unnamed on purpose: they name
        # themselves on the profile, and a guess from an address is a worse
        # answer there than a blank one.
        display_name=_name_from_email(body.email) if body.account_type == "student" else None,
        email_verified=not verification_required,
    )
    user = await users.update_account(db, user["_id"], _account_facts(birth_year, body.country)) or user
    fallback_name = "My family" if body.account_type == "parent" else "My learning space"
    family_name = body.family_name or fallback_name
    family = await families.create(db, family_name, owner_id=user["_id"])
    role = "owner" if body.account_type == "parent" else "student"
    await memberships.add(db, user["_id"], family["_id"], role=role)

    # A student is their own learner, and needs the row to prove it.
    #
    # Without one they had a `learnerId` of `None`, and every learner-scoped
    # thing in the service quietly had nowhere to go: progress and the daily
    # goal fell back to a per-device id, `childSettings` could not be written
    # for them at all, and `/sync/profile` had no subject. The role existed and
    # almost nothing behind it did.
    #
    # A parent gets no row here on purpose — an adult managing a household is
    # not a learner, and their children get rows of their own when they are
    # added.
    learner_id = None
    if role == "student":
        learner = await learners.create(db, family["_id"], _name_from_email(body.email), birth_year)
        learner_id = learner["_id"]

    if verification_required:
        sent = await _send_verification(db, user)
        if not await _may_confirm_later(db):
            return EmailVerificationPending(email=body.email, emailSent=sent)

    return await _issue(db, family["_id"], role, user_id=user["_id"],
                        learner_id=learner_id, device_name=body.device_name,
                        install_id=body.install_id)


@router.post("/email/resend", status_code=status.HTTP_204_NO_CONTENT)
async def resend_verification(
    body: EmailVerificationResendIn, db: Db, request: Request
) -> None:
    """Send a fresh link without revealing whether the address is registered."""
    await limiter.hit(db, "verify:ip", _caller(request), VERIFY_RESEND_PER_IP)
    await limiter.hit(
        db, "verify:email", body.email.lower(), VERIFY_RESEND_PER_ACCOUNT
    )
    user = await users.by_email(db, body.email)
    if not user or user.get("status", "active") == "suspended":
        return
    if not _is_unproved(user):
        return
    await _send_verification(db, user)


@router.post("/email/verify")
async def verify_email(
    body: EmailVerificationIn, db: Db, request: Request
) -> TokenPair | EmailConfirmed:
    await limiter.hit(db, "verify:token:ip", _caller(request), VERIFY_TOKEN_PER_IP)
    user = await users.verify_email_token(db, tokens.hash_refresh(body.token), now())
    if not user:
        raise Unauthorized(
            "That verification link has expired or has already been used.",
            "verification_invalid",
        )
    await limiter.clear(db, "verify:email", user["email"].lower())
    if body.confirm_only:
        return EmailConfirmed()
    await users.touch_login(db, user["_id"])
    return await _issue_for_user(
        db, user, device_name=body.device_name, install_id=body.install_id
    )


@router.post("/login")
async def login(body: LoginIn, db: Db, request: Request) -> TokenPair:
    # Two windows: one machine grinding through accounts, and a distributed
    # attempt at one account. Either alone leaves the other open.
    await limiter.hit(db, "login:ip", _caller(request), LOGIN_PER_IP)
    await limiter.hit(db, "login:email", body.email.lower(), LOGIN_PER_ACCOUNT)

    user = await users.by_email(db, body.email)
    # Same message either way: which half was wrong is not the caller's business.
    if not user or not user.get("passwordHash") or not passwords.verify_password(user["passwordHash"], body.password):
        raise Unauthorized("That email and password do not match.", "bad_credentials")
    if user.get("status", "active") == "suspended":
        raise Forbidden("This account is suspended. Contact an administrator.", "account_suspended")
    if _is_unconfirmed(user) and not await _may_confirm_later(db):
        raise Forbidden(
            "Verify your email before signing in. You can request a new link from the sign-in screen.",
            "email_not_verified",
        )

    # A correct password clears the budget, so a person who mistyped twice and
    # then got it right is not still counted against on their next sign-in.
    await limiter.clear(db, "login:email", body.email.lower())

    await users.touch_login(db, user["_id"])
    return await _issue_for_user(
        db, user, device_name=body.device_name, install_id=body.install_id
    )


def _google_controls_email(claims: dict) -> bool:
    """Whether Google remains authoritative for the address in this token."""
    email = str(claims.get("email", "")).lower()
    return email.endswith("@gmail.com") or bool(claims.get("hd"))


@router.post("/google")
async def google_auth(body: GoogleAuthIn, db: Db, request: Request) -> TokenPair:
    """Exchange a verified Google identity for Koda's normal token pair."""
    cfg = settings()
    if not cfg.google_client_id:
        raise Forbidden("Google sign-in is not configured.", "google_not_configured")

    # Token verification performs a public-key lookup and is synchronous, so it
    # belongs off the event loop. Limit the caller first so it cannot be used as
    # an unlimited verification proxy.
    await limiter.hit(db, "google:ip", _caller(request), LOGIN_PER_IP)
    try:
        claims = await run_in_threadpool(
            google_identity.verify, body.credential, cfg.google_client_id
        )
    except (ValueError, TypeError):
        raise Unauthorized(
            "Google sign-in could not be verified.", "google_token_invalid"
        ) from None

    subject = claims.get("sub")
    email = str(claims.get("email", "")).strip().lower()
    if not subject or not email or claims.get("email_verified") is not True:
        raise Unauthorized(
            "Google did not provide a verified email address.", "google_email_unverified"
        )

    await limiter.hit(db, "google:account", str(subject), LOGIN_PER_ACCOUNT)
    user = await users.by_google_sub(db, str(subject))

    if not user:
        user = await users.by_email(db, email)
        if user:
            # Gmail and Workspace addresses remain controlled by Google. For a
            # third-party address Google only knows it was verified sometime in
            # the past, so silently linking it could join the wrong account.
            if not _google_controls_email(claims):
                raise Conflict(
                    "That email already has a Koda account. Sign in with its password instead.",
                    "google_link_required",
                )
            unproved = _is_unconfirmed(user)
            linked = await users.link_google(db, user["_id"], str(subject))
            if not linked:
                raise Conflict(
                    "That Koda account is already connected to another Google account.",
                    "google_identity_conflict",
                )
            if unproved:
                # Whoever typed this address at sign-up never showed it was
                # theirs; Google just showed whose it is. Their password and
                # sessions end here, or a stranger could keep a way in.
                await users.drop_password(db, user["_id"])
                await devices.revoke_all_for_user(db, user["_id"])
        else:
            if not body.create_account:
                raise NotFound(
                    "No Koda account uses this Google account. Choose Create account first.",
                    "google_account_missing",
                )
            if not await system_repo.value_of(db, "account.signupOpen", True):
                raise Forbidden(
                    "This deployment is not accepting new accounts.", "signup_closed"
                )

            birth_year = _check_age(body.birth_year, body.age_confirmed)
            student = body.account_type == "student"
            display_name = str(claims.get("name", "")).strip()[:80] or None
            user = await users.create(
                db,
                email,
                None,
                display_name=display_name or (_name_from_email(email) if student else None),
                google_sub=str(subject),
            )
            user = await users.update_account(db, user["_id"], _account_facts(birth_year, body.country)) or user
            family = await families.create(
                db,
                body.family_name or ("My learning space" if student else "My family"),
                owner_id=user["_id"],
            )
            # As an email sign-up does: "For myself" is a student, their own learner.
            await memberships.add(db, user["_id"], family["_id"], role="student" if student else "owner")
            if student:
                await learners.create(
                    db, family["_id"], display_name or _name_from_email(email), birth_year
                )

    if user.get("status", "active") == "suspended":
        raise Forbidden(
            "This account is suspended. Contact an administrator.", "account_suspended"
        )

    await limiter.clear(db, "google:account", str(subject))
    await users.touch_login(db, user["_id"])
    return await _issue_for_user(
        db, user, device_name=body.device_name, install_id=body.install_id
    )


#: How long a reset link works. Long enough to walk to another device and read
#: the mail; short enough that a message left open in an inbox is not a standing
#: key to the account.
RESET_TTL = timedelta(minutes=30)


@router.post("/password/forgot", status_code=status.HTTP_204_NO_CONTENT)
async def forgot_password(body: ForgotIn, db: Db, request: Request) -> None:
    """Send a reset link, if that address has an account.

    **Always 204**, whatever happens. The signup route already takes care not to
    confirm which addresses have accounts, and this is the same rule: a
    different answer for a known address turns this endpoint into a way to
    enumerate every family on the deployment.

    That also means a failure to send is silent to the caller. It is logged, and
    the person can ask again — which is the right trade for not leaking.
    """
    await limiter.hit(db, "forgot:ip", _caller(request), FORGOT_PER_IP)
    await limiter.hit(db, "forgot:email", body.email.lower(), FORGOT_PER_ACCOUNT)

    user = await users.by_email(db, body.email)
    if not user or user.get("status", "active") == "suspended":
        return

    token, token_hash = tokens.new_refresh_token()
    await users.set_reset_token(db, user["_id"], token_hash, now() + RESET_TTL)

    link = f"{settings().app_base_url}/reset?token={token}"
    await mail.send(
        user["email"],
        "Reset your Koda password",
        (
            "Somebody asked to reset the password on this Koda account.\n\n"
            f"Open this link to choose a new one:\n{link}\n\n"
            "The link works once and expires in 30 minutes.\n\n"
            "If this was not you, nothing has changed and you can ignore this "
            "message — your password still works."
        ),
    )


@router.post("/password/reset", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(body: ResetIn, db: Db, request: Request) -> None:
    """Spend a reset token for a new password.

    Every session ends, and this one is not spared — unlike a deliberate change
    by somebody who knows their current password. A reset is what you do when
    you think another person has your account, so anything already signed in is
    exactly what has to go.
    """
    await limiter.hit(db, "reset:ip", _caller(request), FORGOT_PER_IP)

    user = await users.by_reset_token(db, tokens.hash_refresh(body.token), now())
    if not user:
        raise Unauthorized("That reset link has expired or has already been used.", "reset_invalid")

    await users.set_password(db, user["_id"], passwords.hash_password(body.new_password))
    # Single use, and spent whether or not anything below it succeeds.
    await users.clear_reset_token(db, user["_id"])
    # The link reached the mailbox, which is all a confirmation link proves.
    if _is_unproved(user):
        await users.confirm_email(db, user["_id"])
    await devices.revoke_all_for_user(db, user["_id"])


@router.post("/token", include_in_schema=True)
async def token(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Db,
    request: Request,
) -> dict:
    """The same sign-in, form-encoded, for the Swagger Authorize box.

    Exists so a developer reading /docs can sign in there rather than pasting a
    token. `username` is the email — the field name is fixed by the form spec,
    not by us. The app itself uses `/auth/login`.
    """
    pair = await login(
        LoginIn(email=form.username, password=form.password, deviceName="API docs"),
        db,
        request,
    )
    return {
        "access_token": pair.access_token,
        "token_type": "bearer",
        "expires_in": pair.expires_in,
        "refresh_token": pair.refresh_token,
    }


@router.post("/refresh")
async def refresh(body: RefreshIn, db: Db) -> TokenPair:
    presented = tokens.hash_refresh(body.refresh_token)
    device = await devices.by_refresh_hash(db, presented)
    if not device:
        # Not the live token — but possibly the one this device was holding when
        # a rotation it never heard the answer to happened. On a link that drops
        # or stalls that is the common case, not an attack: the request landed,
        # the row rotated, and the reply died on the way back. Refusing it costs
        # a child their session for bad reception, so a recently spent token is
        # honoured and rotated again. It stops working the moment its
        # replacement is presented, which is proof the device received one.
        device = await devices.by_spent_hash(db, presented)
    if not device:
        raise Unauthorized("Please sign in again.", "refresh_invalid")

    # A refresh token is opaque, so its lifetime cannot live inside it the way
    # an access token's does — the only record of its age is when the row it
    # rotates was last seen. Checked here because this is the sole place one is
    # spent: without it `refresh_ttl_days` was a setting nothing read, sessions
    # never ended on their own, and a device list was a list of forever.
    last_seen = device.get("lastSeenAt")
    if last_seen and last_seen < devices.stale_before():
        await devices.revoke(db, device["_id"])
        raise Unauthorized("That session has expired. Sign in again.", "refresh_expired")

    role = "child"
    platform_role = "none"
    extra: list[str] | None = None
    denied: list[str] | None = None
    if device.get("userId"):
        user = await users.by_id(db, device["userId"])
        if not user or user.get("status", "active") == "suspended":
            await devices.revoke(db, device["_id"])
            raise Unauthorized("This account is no longer active.", "account_suspended")
        platform_role = (user or {}).get("platformRole", "none")
        if device.get("familyId"):
            membership = await memberships.get(db, device["userId"], device["familyId"])
            role = (membership or {}).get("role", "parent")
            extra = (membership or {}).get("extraPermissions")
            denied = (membership or {}).get("deniedPermissions")
        else:
            role = platform_role

    # Rotation: the presented token becomes the spare as the new one is written,
    # and whatever was in the spare slot before it dies here.
    return await _issue(db, device.get("familyId"), role, user_id=device.get("userId"),
                        learner_id=device.get("learnerId"), device_id=device["_id"],
                        platform_role=platform_role, extra=extra, denied=denied,
                        spent_hash=presented)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, dependencies=[AUTHENTICATED])
async def logout(p: CurrentPrincipal, db: Db) -> None:
    if p.device_id:
        await devices.revoke(db, p.device_id)


@router.get("/me", dependencies=[AUTHENTICATED])
async def me(p: CurrentPrincipal, db: Db) -> MeOut:
    family = await families.by_id(db, p.family_id) if p.family_id else None
    user = await users.by_id(db, p.subject_id) if p.kind == "user" else None
    learner = (
        await learners.by_id(db, p.learner_id, p.family_id)
        if p.learner_id and p.family_id
        else None
    )
    # A learner's picture is their 3D character, a student's too: the account behind them has no say.
    avatar_seed = (
        await learners.ensure_avatar_seed(db, learner["_id"], p.family_id)
        if learner and p.family_id
        else await users.ensure_avatar_seed(db, user["_id"])
        if user
        else f"a_{p.subject_id}"
    )
    # A child joined when their profile was made; everybody else when their
    # account was. Absent only for a device with neither, which cannot happen
    # behind AUTHENTICATED but is typed as possible.
    joined = (learner or user or {}).get("createdAt")
    return MeOut(
        joinedAt=joined.isoformat() if joined else None,
        userId=user["_id"] if user else None,
        email=user["email"] if user else None,
        displayName=user.get("displayName") if user else None,
        avatarSeed=avatar_seed,
        familyId=p.family_id,
        familyName=family["name"] if family else None,
        role=p.role,
        platformRole=p.platform_role,
        learnerId=p.learner_id,
        learnerName=learner["displayName"] if learner else None,
        learnerBirthYear=learner.get("birthYear") if learner else None,
        country=user.get("country") if user else None,
        emailVerified=not (user and _is_unproved(user)),
        permissions=(
            p.permissions
            if p.permissions is not None
            else sorted(rbac.effective_permissions(p.role))
        ),
        views=await _views_for(db, user),
    )


@router.patch("/me/avatar", dependencies=[AUTHENTICATED])
async def update_my_avatar(body: AvatarIn, p: CurrentPrincipal, db: Db) -> AvatarOut:
    """Change an adult's picture. A learner's follows their character (the ``companion`` record), so it stays."""
    if p.learner_id and p.family_id:
        return AvatarOut(avatarSeed=await learners.ensure_avatar_seed(db, p.learner_id, p.family_id))
    seed = body.avatar_seed.strip()
    if p.kind != "user" or not await users.update_account(db, p.subject_id, {"avatarSeed": seed}):
        raise NotFound("No account is available for this avatar.")
    return AvatarOut(avatarSeed=seed)


@router.patch("/me/password", dependencies=[AUTHENTICATED])
async def change_my_password(
    body: PasswordChangeIn, p: CurrentPrincipal, db: Db
) -> PasswordChangeOut:
    """Change the password of whoever is holding the token.

    Like `PATCH /auth/me`, no permission is named: the only account this can
    reach is the one the token was issued for. Knowing the current password is
    what authorises it — a device left unlocked on a kitchen table should not be
    enough to lock its owner out of their own family.

    Deliberately separate from `POST /admin/users/{id}/password`, which is an
    administrator acting on somebody else and needs `user:manage`. Same effect,
    different act, different authority.
    """
    if p.kind != "user" or not p.subject_id:
        # A child's device has no password to change. It joined with a code.
        raise Forbidden("This device does not sign in with a password.", "no_password_account")

    user = await users.by_id(db, p.subject_id)
    if not user:
        raise NotFound("No account is available to edit.")

    # Budgeted per account. Nobody types their own password ten times a minute,
    # and a borrowed unlocked laptop should not be an unlimited guessing seat.
    await limiter.hit(db, "password:user", p.subject_id, LOGIN_PER_ACCOUNT)

    if not user.get("passwordHash"):
        raise Forbidden(
            "This account signs in with Google and does not have a password.",
            "no_password_account",
        )
    if not passwords.verify_password(user["passwordHash"], body.current_password):
        raise Unauthorized("That is not your current password.", "bad_credentials")

    await limiter.clear(db, "password:user", p.subject_id)
    await users.set_password(db, p.subject_id, passwords.hash_password(body.new_password))

    # Every other session ends. Somebody changing their password may be doing it
    # because another person has been in the account — and this device is spared
    # so the act itself does not sign them out for performing it.
    signed_out = await devices.revoke_all_for_user(
        db, p.subject_id, except_device_id=p.device_id
    )
    return PasswordChangeOut(signedOutSessions=signed_out)


@router.patch("/me", dependencies=[AUTHENTICATED])
async def update_my_profile(body: ProfileIn, p: CurrentPrincipal, db: Db) -> MeOut:
    """Edit the profile of whoever is holding the token, and nobody else.

    Deliberately not `/admin/users/{id}` with the caller's own id: this needs no
    right at all, because the only account it can reach is the one the token was
    issued for. A child editing their own name here is the same gesture as a
    parent editing theirs, which is why one route serves both.
    """
    patch: dict[str, str] = {}
    if body.display_name is not None:
        patch["displayName"] = body.display_name.strip()
    if body.avatar_seed is not None and not p.learner_id:
        patch["avatarSeed"] = body.avatar_seed.strip()

    # Country belongs to the person who signs in, not to a learner row.
    if body.country is not None:
        if p.kind != "user" or not await users.update_account(db, p.subject_id, {"country": body.country}):
            raise NotFound("No account is available to edit.")

    if patch:
        row = None
        if p.learner_id and p.family_id:
            row = await learners.update(db, p.learner_id, p.family_id, patch)
        # Not `elif`. A student is one person with two rows — the account they
        # sign in with and the learner they are — and `/auth/me` reads
        # `displayName` off the user while `learnerName` comes off the learner.
        # Writing only one gives the same person two different names, and which
        # one a screen showed would depend on which field it happened to read.
        if p.kind == "user":
            row = await users.update_account(db, p.subject_id, patch) or row
        if not row:
            raise NotFound("No account is available to edit.")

    # Return the whole profile rather than the patch, so the client stores one
    # answer from one place instead of merging two shapes.
    return await me(p, db)
