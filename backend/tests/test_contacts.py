from .conftest import make_activity, make_contact, make_deal, make_org, ok


def test_name_and_organization_are_required(client):
    reply = client.post("/api/contacts", json={})
    assert reply.status_code == 422
    assert reply.json()["errors"] == {"name": "Required", "organization_id": "Required"}


def test_organization_must_exist(client):
    reply = client.post("/api/contacts", json={"name": "Ann", "organization_id": 999})
    assert reply.status_code == 422
    assert "organization_id" in reply.json()["errors"]


def test_email_and_status_are_checked(client):
    org = make_org(client)
    reply = client.post(
        "/api/contacts", json={"name": "Ann", "organization_id": org["id"], "email": "ann@"}
    )
    assert reply.status_code == 422 and "email" in reply.json()["errors"]
    reply = client.post(
        "/api/contacts", json={"name": "Ann", "organization_id": org["id"], "status": "vip"}
    )
    assert reply.status_code == 422 and "status" in reply.json()["errors"]


def test_status_starts_as_lead(client):
    assert make_contact(client)["status"] == "lead"
    assert make_contact(client, email="ann@example.com")["email"] == "ann@example.com"


def test_status_filter_and_counts(client):
    org = make_org(client)
    make_contact(client, org, name="Acme Lead")
    make_contact(client, org, name="Acme Customer", status="customer")
    make_contact(client, org, name="Other Qualified", status="qualified")
    everyone = ok(client.get("/api/contacts"))
    assert everyone["counts"] == {"all": 3, "lead": 1, "qualified": 1, "customer": 1}
    customers = ok(client.get("/api/contacts", params={"status": "customer"}))
    assert [c["name"] for c in customers["items"]] == ["Acme Customer"]
    # The counts follow the search but ignore the status filter.
    searched = ok(client.get("/api/contacts", params={"status": "customer", "q": "acme"}))
    assert searched["counts"] == {"all": 2, "lead": 1, "qualified": 0, "customer": 1}
    assert searched["total"] == 1


def test_search_covers_the_organization_name(client):
    org = make_org(client, name="Bluewater Freight")
    make_contact(client, org, name="Ann")
    make_contact(client, name="Bob")
    reply = ok(client.get("/api/contacts", params={"q": "bluewater"}))
    assert [c["name"] for c in reply["items"]] == ["Ann"]
    assert reply["items"][0]["organization"] == {"id": org["id"], "name": "Bluewater Freight"}


def test_search_covers_email_phone_and_job_title(client):
    make_contact(client, name="Ann", email="ann@harbor.example", phone="555-0101")
    make_contact(client, name="Bob", job_title="Head of Finance")
    for q, expected in (("harbor", "Ann"), ("0101", "Ann"), ("finance", "Bob")):
        assert [c["name"] for c in ok(client.get("/api/contacts", params={"q": q}))["items"]] == [
            expected
        ]


def test_options_are_the_organizations_contacts(client):
    org = make_org(client)
    ann = make_contact(client, org, name="Ann")
    make_contact(client, name="Elsewhere")
    options = ok(client.get("/api/contacts/options", params={"organization_id": org["id"]}))
    assert options == [{"id": ann["id"], "name": "Ann"}]


def test_main_contact_of_any_deal_cannot_be_deleted(client):
    contact = make_contact(client)
    open_deal = make_deal(client, contact, name="Open one")
    closed = make_deal(client, contact, name="Closed one", stage="lost")
    check = ok(client.get(f"/api/contacts/{contact['id']}/delete-check"))
    assert check["can_delete"] is False
    assert {b["id"] for b in check["blockers"]} == {open_deal["id"], closed["id"]}
    reply = client.delete(f"/api/contacts/{contact['id']}")
    assert reply.status_code == 409
    assert reply.json()["blockers"] == check["blockers"]


def test_deleting_a_contact_deletes_their_activities(client):
    contact = make_contact(client)
    a = make_activity(client, contact_id=contact["id"])
    make_activity(client, contact_id=contact["id"])
    check = ok(client.get(f"/api/contacts/{contact['id']}/delete-check"))
    assert check == {"can_delete": True, "blockers": [], "activity_count": 2}
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    assert client.delete(f"/api/activities/{a['id']}").status_code == 404


def test_changing_organization_leaves_deals_alone(client):
    contact = make_contact(client)
    deal = make_deal(client, contact)
    other = make_org(client)
    ok(client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": other["id"]}))
    after = ok(client.get(f"/api/deals/{deal['id']}"))
    assert after["organization_id"] == contact["organization_id"]
    assert after["contact_id"] == contact["id"]


def test_status_changed_by_hand_adds_no_entry_and_can_go_down(client):
    contact = make_contact(client, status="customer")
    edited = ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "lead"}))
    assert edited["status"] == "lead"
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["timeline"] == []


def test_get_includes_organization_and_deals(client):
    org = make_org(client, name="Acme")
    contact = make_contact(client, org)
    deal = make_deal(client, contact)
    detail = ok(client.get(f"/api/contacts/{contact['id']}"))
    assert detail["organization"] == {"id": org["id"], "name": "Acme"}
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]


def test_explicit_nulls_are_accepted(client):
    org = make_org(client)
    body = {
        "name": "Ann",
        "organization_id": org["id"],
        "email": None,
        "phone": None,
        "job_title": None,
    }
    contact = ok(client.post("/api/contacts", json=body), 201)
    assert contact["email"] is None
    reply = client.post("/api/contacts", json=body | {"email": "x" * 330 + "@example.com"})
    assert reply.status_code == 422 and "email" in reply.json()["errors"]
