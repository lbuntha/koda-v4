"""The app factory.

Routers are mounted under /v1 here and nowhere else, so the version prefix is
one string rather than a decoration on every route.
"""

import asyncio
import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware

from app import boot, errors
from app import db as database
from app.art_defaults import load_defaults as load_art_defaults
from app.indexes import ensure_indexes
from app.menu_defaults import DEFAULT_MENU, LEGACY_ICONS
from app.middleware.requests import RequestContextMiddleware
from app.persona_defaults import DEFAULT_PERSONAS
from app.plan_defaults import DEFAULT_PLANS
from app.repos import art as art_repo
from app.repos import city_cards as city_cards_repo
from app.repos import daily_puzzles as daily_puzzles_repo
from app.repos import defaults as defaults_repo
from app.repos import khmer_path as khmer_path_repo
from app.repos import learners as learners_repo
from app.repos import library as library_repo
from app.repos import menu as menu_repo
from app.repos import music as music_repo
from app.repos import paths as paths_repo
from app.repos import personas as personas_repo
from app.repos import plans as plans_repo
from app.repos import platform_roles as platform_roles_repo
from app.repos import rebus as rebus_repo
from app.repos import skills as skills_repo
from app.repos import sound_names as sound_names_repo
from app.repos import system as system_repo
from app.role_defaults import DEFAULT_PLATFORM_ROLES
from app.routers import (
    admin_cleanup,
    admin_content,
    admin_roles,
    admin_users,
    ai_keys,
    art,
    art_images,
    auth,
    billing,
    city_cards,
    daily_puzzles,
    defaults,
    devices,
    email_links,
    family,
    free_offer,
    group_rooms,
    health,
    house_visits,
    khmer_path,
    koda_usage,
    leaderboard,
    learners,
    library,
    menu,
    music,
    notifications,
    online_presence,
    paths,
    payway_checkout,
    payway_credentials,
    personas,
    play,
    presence,
    profile,
    push,
    rebus,
    rebus_images,
    rebus_rooms,
    rewards,
    setting_history,
    shop,
    skill_registrations,
    skill_voice,
    skill_voice_jobs,
    skills,
    sound_names,
    study_feed,
    sync,
    system,
    tasks,
    teaching,
    trace,
    translations,
    voice_notes,
    whats_new,
)
from app.services import picture_refund
from app.services.city_presence import CityPresence
from app.services.house_visits import HouseVisits
from app.settings import Settings, settings
from app.skill_defaults import load_defaults as load_skill_defaults
from app.system_defaults import DEFAULT_SETTINGS

log = logging.getLogger("koda.api")

API_PREFIX = "/v1"


def refuse_unsafe_deployment(cfg: Settings) -> None:
    """
    Stop a deployment that would run but not work.

    Both of these are silent in their own way. A development secret in
    production is a door left open that nothing reports; a missing audio bucket
    writes every recording to the instance's own disk, where it dies with the
    instance and was never visible to the other instances behind the same URL —
    so a book reads aloud for whoever recorded it and is silent for every other
    family, with nothing anywhere saying why. Neither is worth serving, and a
    deployment that refuses to start says so where somebody will see it.

    Development is exempt: there the folder is a real folder on a real disk.
    """
    if cfg.is_dev:
        return
    if cfg.jwt_secret.startswith("dev-only-change-me"):
        raise RuntimeError("JWT_SECRET is still the development default — refusing to start.")
    if not cfg.library_audio_bucket and not cfg.data_dirs_persist:
        raise RuntimeError(
            "LIBRARY_AUDIO_BUCKET is not set — refusing to start. "
            "Book recordings would be written to this instance's own disk, "
            "lost on the next deploy and invisible to every other instance. "
            "On a single server whose data folder is a volume, set DATA_DIRS_PERSIST=true."
        )


async def _each(items, step, limit: int = 16) -> list:
    """`step` over every item at once, at most `limit` in flight, results in order.

    Each seed touches its own row, so their order never mattered — only the
    wait did: one at a time, every item was a full round trip to the database.
    The limit keeps a cold start from opening a connection per item.
    """
    gate = asyncio.Semaphore(limit)

    async def one(item):
        async with gate:
            return await step(item)

    return await asyncio.gather(*(one(item) for item in items))


async def _prepare(db) -> None:
    """Indexes and every seeded default. Idempotent; see `app.boot` for when it runs."""
    await ensure_indexes(db)

    # The sidebar has to exist for a deployment to be usable, so it is seeded
    # here rather than by a second command somebody has to remember.
    seeded = sum(await _each(DEFAULT_MENU, lambda item: menu_repo.seed_default(db, item)))
    if seeded:
        log.info("seeded %s default menu items", seeded)

    # Seeding only inserts, so a gate tightened in `menu_defaults.py` would
    # never reach a database that already has the row. Who may see an entry is
    # the code's decision, so it is re-applied whenever a release first starts
    # (see `app.boot`) — except where an operator has pinned it from the Menu screen.
    regated = sum(await _each(DEFAULT_MENU, lambda item: menu_repo.reconcile_visibility(db, item)))
    if regated:
        log.info("re-applied visibility to %s menu items", regated)

    # Learn now opens a skill catalog. Lesson totals live inside each selected
    # skill, so retire the old sidebar badge only when it is still exactly the
    # value Koda shipped; a publisher's custom badge remains theirs.
    if await menu_repo.remove_legacy_badge(db, "game", "{lessons} Levels"):
        log.info("removed the legacy lesson-count badge from Learn")
    if await menu_repo.remove_legacy_badge(db, "home", "Pathway"):
        log.info("removed the legacy Pathway badge from Dashboard")
    if await menu_repo.replace_legacy_label(db, "home", "Dashboard", "Home"):
        log.info("renamed the legacy Dashboard menu item to Home")
    # The Khmer Path Studio builds a course for any language now.
    if await menu_repo.replace_legacy_label(db, "khmer-path-studio", "Khmer Path Studio", "Language Studio"):
        log.info("renamed the Khmer Path Studio menu item to Language Studio")
    if await menu_repo.replace_legacy_label(db, "game", "Learn", "Discovery"):
        log.info("renamed the Learn menu item to Discovery")
    if await menu_repo.replace_legacy_label(db, "koda", "Ask Koda", "Teaching Library"):
        log.info("renamed the Ask Koda menu item to Teaching Library")
    if await menu_repo.remove_legacy_badge(db, "koda", "Assistant"):
        log.info("removed the legacy Assistant badge from Teaching Library")
    settled = sum(await _each(DEFAULT_MENU, lambda item: menu_repo.settle_capitals(db, item)))
    if settled:
        log.info("gave %s menu items typed in capitals their own name back", settled)

    # Profile and Settings no longer carry a badge. Both said what the row
    # already says — a badge earns its place by adding something the label does
    # not. Retired by exact match, so an operator's own wording stays theirs.
    if await menu_repo.remove_legacy_badge(db, "profile", "You"):
        log.info("removed the legacy You badge from Profile")
    if await menu_repo.remove_legacy_badge(db, "settings", "Preferences"):
        log.info("removed the legacy Preferences badge from Settings")

    # Every row moved from a line glyph to drawn artwork. Exact match
    # again, so only an icon nobody has changed follows the code.
    shipped_icons = {item["itemId"]: item["icon"] for item in DEFAULT_MENU}
    redrawn = sum(
        await _each(
            list(LEGACY_ICONS.items()),
            lambda pair: menu_repo.replace_legacy_icon(db, pair[0], pair[1], shipped_icons[pair[0]]),
        )
    )
    if redrawn:
        log.info("moved %s menu items onto their drawn icons", redrawn)

    # And an entry the code has stopped shipping is not hidden, it is gone: it
    # leads nowhere, and an operator editing the Menu screen should not be
    # offered a row they cannot make work.
    pruned = await menu_repo.prune_orphans(db, {item["itemId"] for item in DEFAULT_MENU})
    if pruned:
        log.info("pruned %s menu items the code no longer ships", pruned)

    # Art the operator has not touched follows the files it came from, so a
    # redrawn icon ships with the release that redrew it. Said out loud, because
    # "updated" means artwork changed on every screen in every family.
    await art_repo.retire_home_banner(db)
    art_results = await _each(load_art_defaults(), lambda item: art_repo.seed_default(db, item))
    art_seeded = art_results.count("created")
    art_updated = art_results.count("updated")
    if art_seeded:
        log.info("seeded %s default art assets", art_seeded)
    if art_updated:
        log.info("updated %s art assets to match the bundle", art_updated)

    skill_seeded = sum(await _each(load_skill_defaults(), lambda item: skills_repo.seed_default(db, item)))
    if skill_seeded:
        log.info("registered %s bundled skills", skill_seeded)

    # Same rule as the menu: a switch an operator has thrown survives a deploy,
    # and a deployment that has never been configured still has every answer.
    # Plans have to exist before anyone can be on one — and the free plan is the
    # floor every lapsed subscription falls back to, so a deployment without it
    # would have nothing to refuse a family down to.
    planned = sum(await _each(DEFAULT_PLANS, lambda plan: plans_repo.seed_default(db, plan)))
    if planned:
        log.info("seeded %s subscription plans", planned)

    # A child's picture is their 3D character since 2026-12-26; older profiles get theirs once.
    pictured = await learners_repo.adopt_character_pictures(db)
    if pictured:
        log.info("gave %s children their character as profile picture", pictured)

    # Picture sets left the Shop: the coins paid for them go back, once per child.
    children, coins = await picture_refund.refund_all(db)
    if children:
        log.info("gave %s children back %s coins for their Shop pictures", children, coins)

    # Scoring, the streak rule and the badges were family documents until they
    # became the deployment's. A family that had already tuned them keeps what
    # they tuned; see `adopt_family_rules`.
    adopted = await defaults_repo.adopt_family_rules(db)
    if adopted:
        log.info("adopted %s tuned rule sets as deployment defaults", adopted)

    switches = sum(await _each(DEFAULT_SETTINGS, lambda item: system_repo.seed_default(db, item)))
    if switches:
        log.info("seeded %s system settings", switches)

    # Who Koda can be. Seeded here for the reason the menu is: a deployment
    # should not need a second command before the assistant has a teacher, and
    # an empty roster would leave every child with no character at all.
    characters = sum(await _each(DEFAULT_PERSONAS, lambda row: personas_repo.seed_default(db, row)))
    if characters:
        log.info("seeded %s Koda characters", characters)

    # The pre-built Rebus Rush puzzles, copied in once so the Studio can manage
    # them. Create-if-absent: an admin's edits and retirements survive a restart.
    prebuilt = json.loads((Path(__file__).parent / "rebus_seed.json").read_text())
    rebus_new = await rebus_repo.ensure_seed(db, prebuilt)
    if rebus_new:
        log.info("seeded %s Rebus Rush puzzles", rebus_new)

    # The starter daily-puzzle words, published once so the daily puzzle works
    # on day one. Create-if-absent: the Puzzle Studio's edits survive a restart.
    # The Khmer Path's first reading content, as unchecked drafts: a Khmer reader
    # checks each item and the owner publishes. Create-if-absent: edits survive.
    # Language paths (docs/LANGUAGE_PATH_PLAN.md): the first Khmer Path store is
    # copied into the Khmer course once, then the courses, units and stops are
    # seeded create-if-absent.
    adopted = await paths_repo.adopt_khmer_path_stops(db)
    if adopted:
        log.info("moved %s Khmer Path stops into the Khmer course", adopted)
    # Every stop in the item shape all courses share; the consonants get their symbol and kind as content.
    moved = await paths_repo.migrate_items(db)
    filled = await paths_repo.fill_letters(db, "km", json.loads((Path(__file__).parent / "khmer_path_seed.json").read_text()))
    if moved or filled:
        log.info("moved %s path stops to the shared item shape, filled letters on %s", moved, filled)
    # Khmer sound names left the Library for the Language Studio (2026-12-02): bring old recordings over once.
    if sound_moved := await sound_names_repo.move_library_voices(db):
        log.info("moved %s Khmer sound names from the Library", sound_moved)
    seeded_by = await rebus_repo.first_admin_id(db) or rebus_repo.SYSTEM
    course_seed = json.loads((Path(__file__).parent / "path_seed.json").read_text())
    await paths_repo.ensure_courses(db, course_seed["courses"])
    path_seed = json.loads((Path(__file__).parent / "khmer_path_seed.json").read_text())
    path_new = await khmer_path_repo.ensure_seed(db, path_seed, seeded_by)
    # A seed that grew (the Grade 1 book's lessons) reaches drafts and units nobody has edited yet.
    path_refreshed = await paths_repo.refresh_untouched_stops(db, "km", path_seed)
    for course_id, units in course_seed["units"].items():
        await paths_repo.ensure_units(db, course_id, units, seeded_by)
        path_refreshed += await paths_repo.refresh_untouched_units(db, course_id, units)
    # Other courses' starter stops (the English test course), create-if-absent: Studio edits survive.
    for course_id, stops in course_seed.get("stops", {}).items():
        path_new += await paths_repo.ensure_stops(db, course_id, stops, seeded_by)
        path_refreshed += await paths_repo.refresh_untouched_stops(db, course_id, stops)
    if path_new or path_refreshed:
        log.info("seeded %s Khmer Path stops, refreshed %s untouched stops and units", path_new, path_refreshed)

    starter = json.loads((Path(__file__).parent / "daily_puzzle_seed.json").read_text())
    daily_new = await daily_puzzles_repo.ensure_seed(db, starter)
    if daily_new:
        log.info("seeded %s daily puzzles", daily_new)

    # SC12a: the 20 street-sign facts, City Studio's starter cards. Create-if-absent.
    card_seed = json.loads((Path(__file__).parent / "city_card_seed.json").read_text())
    cards_new = await city_cards_repo.ensure_seed(db, card_seed)
    if cards_new:
        log.info("seeded %s City cards", cards_new)

    # SC14: the sample songs, as drafts the owner listens to and publishes in Music Studio.
    song_seed = json.loads((Path(__file__).parent / "music_seed" / "songs.json").read_text())
    songs_new = await music_repo.ensure_seed(db, song_seed)
    if songs_new:
        log.info("seeded %s sample songs", songs_new)

    roles = sum(await _each(DEFAULT_PLATFORM_ROLES, lambda role: platform_roles_repo.seed_default(db, role)))
    if roles:
        log.info("seeded %s platform roles", roles)


@asynccontextmanager
async def lifespan(app: FastAPI):
    cfg = settings()
    refuse_unsafe_deployment(cfg)

    db = database.connect()
    # Skipped when this release already prepared this database: a cold start
    # then costs one read instead of ~400 sequential round trips (app/boot.py).
    release = boot.fingerprint()
    if await boot.is_current(db, release):
        log.info("indexes and defaults already current for this release")
    else:
        await _prepare(db)
        await boot.mark_current(db, release)
    # Every start, not once a release: a seed script or a copy between servers
    # writes books behind the repo's back, and the Studio lists them from their
    # summaries. One query when nothing changed.
    summarised = await library_repo.backfill_summaries(db)
    if summarised:
        log.info("summarised %s library books", summarised)

    log.info("connected to %s", cfg.mongodb_db)
    yield
    await database.close()


def _configure_logging(cfg) -> None:
    """Make the service's own loggers actually appear.

    Without this they do not. Uvicorn configures `uvicorn.*` and nothing else,
    and the root logger defaults to WARNING — so every `log.info` under `koda.*`
    was written, formatted and thrown away. Two things had been quietly missing
    the whole time: the request access log in `middleware/requests.py`, and the
    console mail driver, whose entire job is to put a reset link somewhere a
    developer can read it.

    `force=True` because uvicorn has already installed a root handler by the
    time the factory runs; without it `basicConfig` is a no-op and this comment
    would be describing a fix that does nothing.
    """
    logging.basicConfig(
        level=logging.INFO if cfg.is_dev else logging.WARNING,
        format="%(levelname)s [%(name)s] %(message)s",
        force=True,
    )
    # The service's own loggers stay at INFO in production too: an access log
    # and a failed send are what you read an incident from.
    logging.getLogger("koda").setLevel(logging.INFO)


def create_app() -> FastAPI:
    cfg = settings()
    _configure_logging(cfg)
    app = FastAPI(
        title="Koda API",
        version="0.1.0",
        summary="Sync, accounts and roles for Koda — see docs/BACKEND.md",
        lifespan=lifespan,
        # The schema is the one thing here that answers without a token, so it
        # is only served in development. In production it would hand anyone a
        # map of every route and body shape for nothing.
        docs_url=f"{API_PREFIX}/docs" if cfg.is_dev else None,
        openapi_url=f"{API_PREFIX}/openapi.json" if cfg.is_dev else None,
        redoc_url=None,
    )

    # Only needed when the app is served from another origin; same-origin
    # deployments go through the Express /v1 proxy and never preflight.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["Authorization", "Content-Type"],
    )

    app.add_middleware(RequestContextMiddleware)

    # JSON goes out gzipped: a course's drafts are ~400 KB as text and ~10x smaller
    # compressed, on phones with slow, unstable internet. Nginx only gzips HTML,
    # so it has to happen here. Audio and images are left as they are (Starlette's defaults).
    app.add_middleware(GZipMiddleware, minimum_size=1024)

    errors.install(app)

    app.state.city_presence = CityPresence()
    app.state.online_presence = CityPresence()
    app.state.house_visits = HouseVisits()
    for router in (
        health.router,
        auth.router,
        admin_cleanup.router,
        admin_content.router,
        ai_keys.router,
        admin_roles.router,
        admin_users.router,
        art.router,
        billing.router,
        free_offer.router,
        payway_checkout.router,
        payway_credentials.router,
        defaults.router,
        devices.router,
        email_links.router,
        family.router,
        learners.router,
        leaderboard.router,
        study_feed.router,
        teaching.router,
        khmer_path.router,
        paths.router,
        library.router,
        menu.router,
        music.router,
        notifications.router,
        online_presence.router,
        house_visits.router,
        personas.router,
        play.router,
        presence.router,
        profile.router,
        push.router,
        city_cards.router,
        daily_puzzles.router,
        rebus.router,
        rebus_images.router,
        art_images.files,
        art_images.router,
        rebus_rooms.router,
        rewards.router,
        group_rooms.router,
        koda_usage.router,
        skill_registrations.router,
        skill_voice.router,
        sound_names.router,
        skill_voice_jobs.router,
        shop.router,
        sync.router,
        setting_history.router,
        system.router,
        skills.router,
        tasks.router,
        trace.router,
        translations.router,
        voice_notes.router,
        whats_new.router,
    ):
        app.include_router(router, prefix=API_PREFIX)

    return app


app = create_app()
