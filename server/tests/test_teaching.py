from app.repos import users
from app.security import passwords


async def test_operator_teaching_library(client, db, signup_body):
    await users.create(db, "teaching@example.com", passwords.hash_password("123456"), platform_role="core")
    token = (await client.post("/auth/login", json={"email": "teaching@example.com", "password": "123456"})).json()
    admin = {"Authorization": f"Bearer {token['accessToken']}"}
    family = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {family['accessToken']}"}
    library = "/teaching/library"
    url = f"{library}/join"
    refs = ["counting/quick-dice-patterns", "counting/quick-dot-groups"]
    strategy = {"name": "Groups", "lessonRefs": refs, "en": {"explanation": "Find a pair."}, "km": {}}

    async def save(action, revision, headers=admin):
        return await client.put(url, json={"action": action, "strategy": strategy, "revision": revision}, headers=headers)

    async def read(ref):
        response = await client.get(f"/teaching/lessons/{ref}", headers=parent)
        assert response.status_code == 200
        return response.json()

    assert (await client.get(library, headers=parent)).status_code == 403
    assert (await save("publish", 0, parent)).status_code == 403
    assert (await save("draft", 0)).json()["revision"] == 1
    assert await read(refs[0]) == []
    assert (await save("publish", 1)).status_code == 400
    strategy["km"]["explanation"] = "រកមួយគូ។"
    for invalid in ("counting/missing", "counting/practice-subitize", refs[0]):
        strategy["lessonRefs"] = [refs[0], invalid]
        assert (await save("publish", 1)).status_code == 400
    strategy["lessonRefs"] = refs
    assert (await save("publish", 1)).json()["published"]
    first = await read(refs[0])
    assert first == await read(refs[1])
    assert len(first) == 1 and set(first[0]) == {"id", "en", "km", "version"}
    assert first[0]["version"] == 2
    strategy["en"]["explanation"] = "A draft"
    assert (await save("draft", 2)).json()["hasDraft"]
    assert (await save("publish", 2)).status_code == 409
    assert (await save("draft", 0)).status_code == 409
    assert await read(refs[0]) == first
    assert (await client.get(library, headers=admin)).json()[0]["strategy"]["en"]["explanation"] == "A draft"
    strategy["lessonRefs"] = refs[:1]
    assert (await save("publish", 3)).status_code == 200
    assert (await read(refs[0]))[0]["en"]["explanation"] == "A draft"
    assert (await read(refs[0]))[0]["version"] == 4
    assert await read(refs[1]) == []
    assert (await save("withdraw", 4)).status_code == 200
    assert await read(refs[0]) == []
