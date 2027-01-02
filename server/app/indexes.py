"""Every index in one list.

Mongo needs index management, not schema migration, so this file *is* the
migration story: it is applied on startup and by `python -m app.cli migrate`.
Creating an index that already exists is a no-op, which is what makes that safe.
"""

import asyncio

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING, IndexModel
from pymongo.errors import OperationFailure

INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        # Looking a reset token up by its hash. Sparse: almost no user has one
        # outstanding at any moment, and an index over mostly-absent fields
        # should not carry a row for every account.
        IndexModel([("resetTokenHash", ASCENDING)], name="by_reset_token", sparse=True),
        IndexModel(
            [("verificationTokenHash", ASCENDING)],
            name="by_verification_token",
            sparse=True,
        ),
        IndexModel([("email", ASCENDING)], unique=True, name="email_unique"),
        # Google's `sub`, not an email address, is the durable provider identity.
        # Partial so password-only users carrying null do not collide.
        IndexModel(
            [("googleSub", ASCENDING)],
            unique=True,
            name="google_sub_unique",
            partialFilterExpression={"googleSub": {"$type": "string"}},
        ),
    ],
    "platform_roles": [
        IndexModel([("roleId", ASCENDING)], unique=True, name="platform_role_unique"),
    ],
    "families": [
        IndexModel([("ownerId", ASCENDING)], name="by_owner"),
        IndexModel([("createdAt", DESCENDING), ("_id", DESCENDING)], name="by_created"),
    ],
    "upgrade_requests": [
        IndexModel([("requestedAt", ASCENDING), ("_id", ASCENDING)], name="by_requested_at"),
    ],
    "billing_payments": [
        IndexModel(
            [("familyId", ASCENDING)],
            unique=True,
            name="one_open_checkout",
            partialFilterExpression={"open": True},
        ),
        IndexModel(
            [("familyId", ASCENDING), ("paidAt", DESCENDING), ("_id", DESCENDING)],
            name="by_family_payment_date",
        ),
    ],
    "memberships": [
        IndexModel(
            [("userId", ASCENDING), ("familyId", ASCENDING)],
            unique=True,
            name="user_family_unique",
        ),
        IndexModel([("familyId", ASCENDING)], name="by_family"),
    ],
    "learners": [
        IndexModel([("familyId", ASCENDING)], name="by_family"),
    ],
    "invites": [
        # Redeeming looks a code up by its hash; the code itself is never stored.
        IndexModel([("codeHash", ASCENDING)], unique=True, name="invite_code_unique"),
        IndexModel([("familyId", ASCENDING)], name="by_family"),
    ],
    "notifications": [
        # The list is always "mine, newest first", so it is one compound index.
        IndexModel([("userId", ASCENDING), ("createdAt", DESCENDING)], name="by_person_recent"),
    ],
    "voice_notes": [
        # A child's list in the report, newest first; also the per-day send count.
        IndexModel([("familyId", ASCENDING), ("learnerId", ASCENDING), ("createdAt", DESCENDING)], name="by_learner_recent"),
    ],
    "notify_schedule": [
        # Keyed by `_id` — one row per person — so there is nothing to index for
        # the read. This is the job's own query: everyone who has told us what
        # hour it is where they are.
        IndexModel([("tzOffsetMinutes", ASCENDING)], name="by_offset", sparse=True),
    ],
    "notify_later": [
        # "Remind me in 1 hour", read by parent and spent the same evening.
        IndexModel([("userId", ASCENDING)], name="by_person"),
        IndexModel([("at", ASCENDING)], expireAfterSeconds=2 * 24 * 3600, name="ttl_2d"),
    ],
    "notify_news": [
        IndexModel([("status", ASCENDING), ("sendAt", ASCENDING)], name="by_due"),
    ],
    "notify_prefs": [
        IndexModel([("userId", ASCENDING)], name="by_person"),
    ],
    "push_log": [
        # The operator's two reads: newest first, and newest of one kind.
        IndexModel([("at", DESCENDING)], name="by_recent"),
        IndexModel([("kind", ASCENDING), ("at", DESCENDING)], name="by_kind_recent"),
        # "Did this parent get it" is the question that arrives as a support
        # message, and it is asked of a list, not of a person's own bell.
        IndexModel([("people", ASCENDING), ("at", DESCENDING)], name="by_person_recent"),
        IndexModel([("at", ASCENDING)], expireAfterSeconds=45 * 24 * 3600, name="ttl_45d"),
    ],
    "push_runs": [
        # No index on the key: the key *is* `_id`, which is what makes a claim
        # atomic. A second job racing the first loses on the unique id rather
        # than on a read that both of them passed.
        #
        # Claims expire on their own, so a deployment nobody runs the nightly
        # sweep on does not accumulate a row per notification for ever.
        IndexModel([("claimedAt", ASCENDING)], expireAfterSeconds=60 * 24 * 3600, name="ttl_60d"),
    ],
    "push_tokens": [
        # One row per token, whoever presents it: the browser only ever hands
        # out one, so a second row for the same token would be a second
        # notification for the same phone.
        IndexModel([("token", ASCENDING)], unique=True, name="push_token_unique"),
        # The send path's own query — a family, optionally one person in it.
        IndexModel([("familyId", ASCENDING), ("userId", ASCENDING)], name="by_recipient"),
        # Revoking a device deletes its tokens, and that lookup is by device.
        IndexModel([("deviceId", ASCENDING)], name="by_device"),
        # The nightly sweep reads by age.
        IndexModel([("refreshedAt", ASCENDING)], name="by_freshness"),
    ],
    "devices": [
        # The refresh token is looked up by its hash — the token itself is never
        # stored, so a database leak cannot be replayed as a session.
        #
        # Partial, not sparse: `sparse` only skips documents where the field is
        # *missing*, so two revoked devices both holding `null` collide on a
        # unique index. Restricting the index to actual strings is what makes
        # "revoke every session" possible at all.
        IndexModel(
            [("refreshHash", ASCENDING)],
            unique=True,
            name="refresh_unique",
            partialFilterExpression={"refreshHash": {"$type": "string"}},
        ),
        # Compound, because the device list is always read in one order —
        # most recently used first — and paging an unindexed sort makes the
        # server sort the whole family for every page.
        IndexModel(
            [("familyId", ASCENDING), ("lastSeenAt", DESCENDING)],
            name="by_family",
        ),
        # Finding the row an install already owns, so signing in again rotates
        # it rather than writing another "This device".
        IndexModel([("installId", ASCENDING), ("revokedAt", ASCENDING)], name="by_install"),
        # The spare hash a rotation leaves behind, looked up when a device
        # presents a token whose replacement never reached it. Not unique: it
        # holds a *copy* of a hash the live index may also be holding, and two
        # revoked rows can both carry nothing.
        IndexModel([("prevRefreshHash", ASCENDING)], name="by_spent_refresh"),
        # When somebody last used Koda, and every session of one account.
        IndexModel([("userId", ASCENDING), ("lastSeenAt", DESCENDING)], name="by_user"),
    ],
    "events": [
        # The whole idempotency story: a replayed batch inserts nothing twice.
        IndexModel(
            [("familyId", ASCENDING), ("eventId", ASCENDING)],
            unique=True,
            name="event_unique",
        ),
        IndexModel(
            [("familyId", ASCENDING), ("learnerId", ASCENDING), ("serverSeq", ASCENDING)],
            name="by_learner_seq",
        ),
        IndexModel(
            [
                ("familyId", ASCENDING),
                ("learnerId", ASCENDING),
                ("type", ASCENDING),
                ("localDay", ASCENDING),
            ],
            name="by_learner_week",
        ),
        # Raw detail ages out; the rollup does not. 400 days keeps "a year of
        # practice still counts" true without an unbounded collection.
        IndexModel([("receivedAt", ASCENDING)], expireAfterSeconds=400 * 24 * 3600, name="ttl_400d"),
    ],
    "docs": [
        IndexModel(
            [("familyId", ASCENDING), ("kind", ASCENDING), ("key", ASCENDING)],
            unique=True,
            name="doc_unique",
        ),
        # Pulls read strictly by cursor, so this is the only access path that
        # has to be fast as a family accumulates settings.
        IndexModel([("familyId", ASCENDING), ("serverSeq", ASCENDING)], name="by_seq"),
    ],
    "rate_limits": [
        # Counters clean themselves up; a limiter nobody prunes becomes a table
        # of every IP that ever signed in.
        IndexModel([("expiresAt", ASCENDING)], expireAfterSeconds=0, name="ttl"),
    ],
    "menu_items": [
        # One row per (family, item). `familyId: null` is the shipped default.
        IndexModel(
            [("familyId", ASCENDING), ("itemId", ASCENDING)],
            unique=True,
            name="menu_item_unique",
        ),
    ],
    "art_images": [
        IndexModel([("id", ASCENDING)], unique=True, name="art_images_id_unique"),
        IndexModel([("category", ASCENDING), ("id", ASCENDING)], name="art_images_by_category"),
    ],
    "art_assets": [
        IndexModel([("id", ASCENDING)], unique=True, name="art_id_unique"),
        IndexModel([("category", ASCENDING), ("id", ASCENDING)], name="art_by_category"),
    ],
    # Koda Library: one row per book; every published revision kept immutable.
    "library_books": [
        IndexModel([("id", ASCENDING)], unique=True, name="library_book_id_unique"),
        IndexModel([("deletedAt", ASCENDING), ("updatedAt", DESCENDING)], name="library_book_recent"),
        # The children's shelf index, answered from this index alone.
        IndexModel([("live", ASCENDING), ("id", ASCENDING), ("liveRev", ASCENDING)], name="library_book_live"),
        # The Studio list: each sort, and the status counts, without opening books.
        IndexModel([("deletedAt", ASCENDING), ("summary.titleKey", ASCENDING), ("id", ASCENDING)], name="library_book_title"),
        IndexModel([("deletedAt", ASCENDING), ("createdAt", DESCENDING)], name="library_book_created"),
        IndexModel([("deletedAt", ASCENDING), ("publishedAt", DESCENDING)], name="library_book_published"),
        # Status counts within the level, language and shelf filters, from the index alone.
        IndexModel(
            [
                ("deletedAt", ASCENDING),
                ("summary.status", ASCENDING),
                ("summary.changed", ASCENDING),
                ("summary.band", ASCENDING),
                ("summary.language", ASCENDING),
                ("summary.category", ASCENDING),
            ],
            name="library_book_status",
        ),
    ],
    # Rebus Rush: every puzzle in any state, each publish, and the one version row.
    "rebus_puzzles": [
        IndexModel([("id", ASCENDING)], unique=True, name="rebus_puzzle_id_unique"),
        IndexModel([("status", ASCENDING), ("category", ASCENDING)], name="rebus_puzzle_by_status"),
    ],
    # Daily puzzles: every word in any state, and which word each line has each day.
    "daily_puzzles": [
        IndexModel([("id", ASCENDING)], unique=True, name="daily_puzzle_id_unique"),
        IndexModel([("lang", ASCENDING), ("level", ASCENDING), ("status", ASCENDING)], name="daily_puzzle_by_line"),
    ],
    # SC12a · City Studio cards: facts, questions and small tasks per City place.
    "city_cards": [
        IndexModel([("id", ASCENDING)], unique=True, name="city_card_id_unique"),
        IndexModel([("status", ASCENDING), ("place", ASCENDING)], name="city_card_by_status"),
    ],
    # SC14 · Learning music: songs in any state.
    "music_tracks": [
        IndexModel([("id", ASCENDING)], unique=True, name="music_track_id_unique"),
        IndexModel([("status", ASCENDING), ("createdAt", ASCENDING)], name="music_track_by_status"),
        IndexModel([("file", ASCENDING)], name="music_track_by_file"),
    ],
    "daily_puzzle_calendar": [
        IndexModel([("slot", ASCENDING), ("day", ASCENDING)], name="daily_puzzle_calendar_by_line"),
    ],
    # Group rooms live for hours, not days: Mongo removes a room once its time is up.
    "rebus_rooms": [
        IndexModel([("expiresAt", ASCENDING)], expireAfterSeconds=0, name="rebus_room_expiry"),
    ],
    # Children waiting to play: read by the friend asked, or by age group. Gone by themselves.
    "play_asks": [
        IndexModel([("to", ASCENDING), ("atMs", ASCENDING)], name="play_ask_for", sparse=True),
        IndexModel([("band", ASCENDING), ("atMs", ASCENDING)], name="play_ask_band", sparse=True),
        IndexModel([("from", ASCENDING)], name="play_ask_from"),
        IndexModel([("expiresAt", ASCENDING)], expireAfterSeconds=0, name="ttl"),
    ],
    "rebus_releases": [
        IndexModel([("number", ASCENDING)], unique=True, name="rebus_release_number_unique"),
    ],
    "library_unit_voices": [
        IndexModel([("unit", ASCENDING)], unique=True, name="library_unit_voice_unique"),
    ],
    "sound_names": [
        IndexModel([("course", ASCENDING), ("unit", ASCENDING)], unique=True, name="sound_name_unique"),
    ],
    "library_images": [
        IndexModel([("id", ASCENDING)], unique=True, name="library_image_id_unique"),
        IndexModel([("source", ASCENDING), ("madeAt", DESCENDING)], name="library_images_by_source", sparse=True),
    ],
    "library_reports": [
        IndexModel([("resolvedAt", ASCENDING), ("bookId", ASCENDING)], name="library_report_open_by_book"),
        IndexModel([("id", ASCENDING)], unique=True, name="library_report_id_unique"),
        IndexModel([("resolvedAt", ASCENDING), ("createdAt", ASCENDING)], name="library_reports_open"),
    ],
    "library_revisions": [
        IndexModel([("bookId", ASCENDING), ("rev", ASCENDING)], unique=True, name="library_revision_unique"),
    ],
    # Koda Trace: items made once, used in collections; published revisions immutable.
    "trace_items": [
        IndexModel([("id", ASCENDING)], unique=True, name="trace_item_id_unique"),
        IndexModel([("deletedAt", ASCENDING), ("updatedAt", DESCENDING)], name="trace_item_recent"),
    ],
    "trace_collections": [
        IndexModel([("id", ASCENDING)], unique=True, name="trace_collection_id_unique"),
        IndexModel([("deletedAt", ASCENDING), ("updatedAt", DESCENDING)], name="trace_collection_recent"),
    ],
    "trace_reports": [
        IndexModel([("id", ASCENDING)], unique=True, name="trace_report_id_unique"),
        IndexModel([("resolvedAt", ASCENDING), ("createdAt", DESCENDING)], name="trace_reports_open"),
    ],
    "trace_revisions": [
        IndexModel([("collectionId", ASCENDING), ("rev", ASCENDING)], unique=True, name="trace_revision_unique"),
    ],
    # One painting per child per picture: a newer one replaces it.
    "trace_paintings": [
        IndexModel([("familyId", ASCENDING), ("learnerId", ASCENDING), ("itemId", ASCENDING)], unique=True, name="trace_painting_unique"),
        IndexModel([("familyId", ASCENDING), ("learnerId", ASCENDING), ("paintedAt", DESCENDING)], name="trace_paintings_recent"),
    ],
    "teaching": [
        IndexModel([("published.lessonRefs", ASCENDING)], name="teaching_by_lesson"),
        IndexModel([("updatedAt", DESCENDING)], name="teaching_recent"),
    ],
    "skill_registry": [
        IndexModel([("id", ASCENDING)], unique=True, name="skill_id_unique"),
        IndexModel([("status", ASCENDING), ("id", ASCENDING)], name="skills_by_status"),
    ],
    "skill_registrations": [
        IndexModel(
            [("ownerType", ASCENDING), ("ownerId", ASCENDING), ("skillId", ASCENDING)],
            unique=True,
            name="owner_skill_unique",
        ),
        IndexModel(
            [("ownerType", ASCENDING), ("ownerId", ASCENDING), ("registeredAt", ASCENDING)],
            name="owner_registration_order",
        ),
    ],
    "skill_voice": [
        # One recording per line per language per skill; Studio upserts on it.
        IndexModel([("skill", ASCENDING), ("lang", ASCENDING), ("text", ASCENDING)], unique=True, name="skill_voice_unique"),
    ],
    # Voice Studio "make all" runs: the newest per skill and language, and the running one.
    "skill_voice_jobs": [
        IndexModel([("skill", ASCENDING), ("lang", ASCENDING), ("createdAt", DESCENDING)], name="skill_voice_jobs_latest"),
        IndexModel([("status", ASCENDING)], name="skill_voice_jobs_status"),
    ],
    "translation_overrides": [
        # One correction per message per language; the editor upserts on it.
        IndexModel([("lang", ASCENDING), ("key", ASCENDING)], unique=True, name="translation_unique"),
    ],
    "system_settings": [
        # Global: there is no family in the key, which is the whole point.
        IndexModel([("settingId", ASCENDING)], unique=True, name="system_setting_unique"),
    ],
    "setting_history": [
        IndexModel([("at", DESCENDING)], name="by_recent"),
        IndexModel([("at", ASCENDING)], expireAfterSeconds=365 * 24 * 3600, name="ttl_365d"),
    ],
    "user_history": [
        IndexModel([("userId", ASCENDING), ("at", DESCENDING)], name="by_person"),
        IndexModel([("familyId", ASCENDING), ("at", DESCENDING)], name="by_family"),
        IndexModel([("at", ASCENDING)], expireAfterSeconds=365 * 24 * 3600, name="ttl_365d"),
    ],
    "concept_totals": [
        IndexModel(
            [("familyId", ASCENDING), ("learnerId", ASCENDING), ("conceptKey", ASCENDING)],
            unique=True,
            name="learner_concept_unique",
        ),
    ],
    "leaderboard_privacy": [
        # Family management reads its learners' choices; public ranking reads
        # do not exist until buddy authorization lands in Phase 2.
        IndexModel(
            [("familyId", ASCENDING), ("sharingEnabled", ASCENDING)],
            name="by_family_sharing",
        ),
        IndexModel(
            [("visibility", ASCENDING), ("sharingEnabled", ASCENDING)],
            name="by_public_sharing",
        ),
    ],
    "study_cheers": [
        # One cheer per viewer per finished lesson; the feed counts by event.
        IndexModel([("eventId", ASCENDING)], name="by_event"),
    ],
    "buddy_invites": [
        IndexModel([("codeHash", ASCENDING)], unique=True, name="buddy_code_unique"),
        IndexModel(
            [("learnerId", ASCENDING), ("expiresAt", DESCENDING)],
            name="by_issuer_recent",
        ),
        IndexModel([("expiresAt", ASCENDING)], expireAfterSeconds=0, name="ttl"),
    ],
    "reward_wins": [
        IndexModel([("learnerId", ASCENDING), ("goal", ASCENDING), ("day", ASCENDING)], unique=True, name="one_a_day"),
        IndexModel([("learnerId", ASCENDING), ("createdAt", DESCENDING)], name="by_learner"),
    ],
    "reward_settings": [
        IndexModel([("familyId", ASCENDING), ("learnerId", ASCENDING)], unique=True, name="by_child"),
    ],
    "koda_usage": [
        IndexModel([("planId", ASCENDING), ("localDay", ASCENDING)], name="koda_usage_by_plan_day"),
    ],
    "buddy_relationships": [
        IndexModel(
            [("participants.learnerId", ASCENDING), ("status", ASCENDING)],
            name="by_participant_status",
        ),
    ],
}


async def ensure_indexes(database: AsyncIOMotorDatabase) -> dict[str, list[str]]:
    """Apply the list, replacing any index whose options have since changed.

    Mongo refuses to redefine an existing index with different options, which
    would otherwise mean a fix like `sparse` → `partialFilterExpression` never
    reaches a database that already ran the old version.
    """

    async def apply(collection: str, models: list[IndexModel]) -> list[str]:
        try:
            return await database[collection].create_indexes(models)
        except OperationFailure as exc:
            # 85 IndexOptionsConflict · 86 IndexKeySpecsConflict
            if exc.code not in (85, 86):
                raise
            for model in models:
                name = model.document["name"]
                await database[collection].drop_index(name)
            return await database[collection].create_indexes(models)

    # Collections are independent, so they are applied side by side: one at a
    # time, each was a round trip to a database that may be a continent away.
    pending = {collection: models for collection, models in INDEXES.items() if models}
    results = await asyncio.gather(*(apply(c, m) for c, m in pending.items()))
    return dict(zip(pending, results, strict=True))
