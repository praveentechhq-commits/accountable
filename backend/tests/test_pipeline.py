from accountable.rules import expected_revenue

from .conftest import TODAY, make_contact, make_deal, ok


def move(client, deal, stage, index=0) -> dict:
    return ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": index}))


def column(pipeline: dict, stage: str) -> list[int]:
    for col in pipeline["stages"]:
        if col["stage"] == stage:
            return [d["id"] for d in col["deals"]]
    raise AssertionError(stage)


def test_six_stages_in_order_with_card_fields(client):
    deal = make_deal(client, value=12500, close_date="2027-01-05")
    pipeline = ok(client.get("/api/pipeline"))
    assert [c["stage"] for c in pipeline["stages"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    card = pipeline["stages"][0]["deals"][0]
    assert card["id"] == deal["id"]
    assert {"name", "value", "close_date", "is_late", "organization", "probability"} <= set(card)
    assert pipeline["today"] == TODAY.isoformat()


def test_move_within_a_column(client):
    contact = make_contact(client)
    a, b, c = (make_deal(client, contact) for _ in range(3))  # top: c, b, a
    pipeline = move(client, c, "new", 2)
    assert column(pipeline, "new") == [b["id"], a["id"], c["id"]]
    positions = [d["position"] for d in pipeline["stages"][0]["deals"]]
    assert positions == [0, 1, 2]
    assert ok(client.get(f"/api/deals/{c['id']}"))["timeline"] == []


def test_move_to_another_column(client):
    contact = make_contact(client)
    target = make_deal(client, contact, stage="negotiation")
    deal = make_deal(client, contact, stage="proposal")
    ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 33}))
    stays = make_deal(client, contact, stage="proposal")
    pipeline = move(client, deal, "negotiation", 1)
    assert column(pipeline, "negotiation") == [target["id"], deal["id"]]
    assert column(pipeline, "proposal") == [stays["id"]]
    for col in pipeline["stages"]:
        assert [d["position"] for d in col["deals"]] == list(range(len(col["deals"])))
    after = ok(client.get(f"/api/deals/{deal['id']}"))
    assert after["stage"] == "negotiation"
    assert after["probability"] == 70  # replaces the one set by hand
    assert [e["description"] for e in after["timeline"]] == ["Moved from Proposal to Negotiation"]


def test_move_to_won_and_back(client):
    contact = make_contact(client)
    deal = make_deal(client, contact, stage="proposal", close_date="2027-02-01")
    move(client, deal, "won")
    won = ok(client.get(f"/api/deals/{deal['id']}"))
    assert won["close_date"] == TODAY.isoformat() and won["probability"] == 100
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["status"] == "customer"
    move(client, deal, "proposal")
    back = ok(client.get(f"/api/deals/{deal['id']}"))
    assert back["close_date"] == TODAY.isoformat() and back["probability"] == 40
    assert back["timeline"][0]["description"] == "Moved from Won to Proposal"
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["status"] == "customer"


def test_index_past_the_end_goes_last(client):
    contact = make_contact(client)
    first = make_deal(client, contact, stage="qualified")
    deal = make_deal(client, contact)
    pipeline = move(client, deal, "qualified", 99)
    assert column(pipeline, "qualified") == [first["id"], deal["id"]]


def test_bad_moves(client):
    deal = make_deal(client)
    reply = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "index": -1})
    assert reply.status_code == 422 and "index" in reply.json()["errors"]
    reply = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "maybe", "index": 0})
    assert reply.status_code == 422 and "stage" in reply.json()["errors"]
    reply = client.post("/api/deals/999/move", json={"stage": "new", "index": 0})
    assert reply.status_code == 404


def test_expected_revenue_rounds_once_on_the_total():
    # The same numbers as lib/pipeline.test.ts.
    deals = [(12_345, 5), (9_999, 20), (33_333, 40), (101, 70)]
    assert expected_revenue(deals) == 16_021
    assert expected_revenue([(1, 50)]) == 1  # 0.5 rounds up
    assert expected_revenue([(1, 49)]) == 0
    assert expected_revenue([]) == 0
