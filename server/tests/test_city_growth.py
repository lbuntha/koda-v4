from app.services.sync import merge_city_growth


def test_growth_joins_nights_without_duplicates():
    phone = {"library": ["2026-12-23", "2026-12-22"], "shop": ["2026-12-22"]}
    tablet = {"library": ["2026-12-22", "2026-12-24", "2026-12-25", "2026-02-30"], "coins": 50}
    result = {"library": ["2026-12-22", "2026-12-23", "2026-12-24"], "shop": ["2026-12-22"]}
    assert merge_city_growth(phone, tablet) == merge_city_growth(tablet, phone) == result
    assert merge_city_growth(result, phone) == result
