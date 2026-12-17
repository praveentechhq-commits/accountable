from .conftest import make_contact, make_deal, make_org, ok


def test_saves_with_only_a_name(client):
    org = make_org(client, name="Acme")
    assert org["name"] == "Acme" and org["website"] is None and org["industry"] is None


def test_name_is_required_and_limited(client):
    for body in ({}, {"name": ""}, {"name": "   "}):
        reply = client.post("/api/organizations", json=body)
        assert reply.status_code == 422
        assert reply.json()["errors"] == {"name": "Required"}
    reply = client.post("/api/organizations", json={"name": "x" * 201})
    assert reply.status_code == 422
    assert reply.json()["errors"]["name"] == "Use 200 characters or fewer."
    assert ok(client.post("/api/organizations", json={"name": "x" * 200}), 201)


def test_website_without_scheme_is_accepted(client):
    assert make_org(client, website="acme.example")["website"] == "acme.example"


def test_get_includes_contacts_and_deals(client):
    org = make_org(client)
    contact = make_contact(client, org, job_title="CFO")
    deal = make_deal(client, contact, value=5000)
    detail = ok(client.get(f"/api/organizations/{org['id']}"))
    assert [c["id"] for c in detail["contacts"]] == [contact["id"]]
    assert detail["contacts"][0]["job_title"] == "CFO"
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]
    assert detail["deals"][0]["value"] == 5000


def test_list_counts_contacts_and_open_value(client):
    org = make_org(client, name="Counted")
    contact = make_contact(client, org)
    make_contact(client, org)
    make_deal(client, contact, value=1000)
    make_deal(client, contact, value=2000, stage="proposal")
    make_deal(client, contact, value=50000, stage="won")
    make_deal(client, contact, value=70000, stage="lost")
    row = ok(client.get("/api/organizations"))["items"][0]
    assert row["contact_count"] == 2
    assert row["open_value"] == 3000


def test_edit(client):
    org = make_org(client, name="Old")
    edited = ok(client.patch(f"/api/organizations/{org['id']}", json={"name": "New"}))
    assert edited["name"] == "New"
    reply = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert reply.status_code == 422 and reply.json()["errors"] == {"name": "Required"}


def test_delete_is_blocked_by_contacts_and_deals(client):
    org = make_org(client)
    contact = make_contact(client, org, name="Ann")
    deal = make_deal(client, contact, name="Big deal")
    check = ok(client.get(f"/api/organizations/{org['id']}/delete-check"))
    assert check["can_delete"] is False
    assert check["blockers"] == [
        {"kind": "contact", "id": contact["id"], "name": "Ann"},
        {"kind": "deal", "id": deal["id"], "name": "Big deal"},
    ]
    reply = client.delete(f"/api/organizations/{org['id']}")
    assert reply.status_code == 409
    assert reply.json()["blockers"] == check["blockers"]
    assert ok(client.get(f"/api/organizations/{org['id']}"))["id"] == org["id"]


def test_delete_without_links(client):
    org = make_org(client)
    check = ok(client.get(f"/api/organizations/{org['id']}/delete-check"))
    assert check == {"can_delete": True, "blockers": [], "activity_count": 0}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_options(client):
    for i in range(25):
        make_org(client, name=f"Opt {i:02d}")
    make_org(client, name="Other")
    options = ok(client.get("/api/organizations/options", params={"q": "opt"}))
    assert len(options) == 20
    assert options[0]["name"] == "Opt 00" and set(options[0]) == {"id", "name"}
    assert [o["name"] for o in options] == sorted(o["name"] for o in options)


def test_unknown_id_is_404(client):
    for reply in (
        client.get("/api/organizations/999"),
        client.patch("/api/organizations/999", json={"name": "x"}),
        client.delete("/api/organizations/999"),
        client.get("/api/organizations/999/delete-check"),
    ):
        assert reply.status_code == 404
        assert reply.json() == {"detail": "That organization doesn't exist."}


def test_industries_lists_those_used(client):
    make_org(client, industry="Retail")
    make_org(client, industry="Healthcare")
    make_org(client, industry="Retail")
    assert ok(client.get("/api/organizations/industries")) == ["Healthcare", "Retail"]


def test_explicit_nulls_and_blanks_are_accepted(client):
    body = {"name": "Nulls", "website": None, "industry": "", "notes": None}
    org = ok(client.post("/api/organizations", json=body), 201)
    assert (org["website"], org["industry"], org["notes"]) == (None, None, None)
    edited = ok(client.patch(f"/api/organizations/{org['id']}", json=body | {"notes": "x"}))
    assert edited["notes"] == "x"
    long = client.patch(f"/api/organizations/{org['id']}", json={"industry": "x" * 101})
    assert long.status_code == 422
    assert long.json()["errors"]["industry"] == "Use 100 characters or fewer."
