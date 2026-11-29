import pytest
from jsonschema import validate

from conftest import CUSTOMER_EMAIL


@pytest.mark.smoke
def test_brands_match_schema(api, schema):
    brands = api.get("/brands").json()
    validate(brands, schema("brand-list"))


def test_category_tree_nests_children_under_parents(api):
    tree = api.get("/categories/tree").json()
    assert tree
    for parent in tree:
        assert parent["parent_id"] is None
        for child in parent.get("sub_categories") or []:
            assert child["parent_id"] == parent["id"]


@pytest.mark.smoke
def test_login_returns_bearer_token(customer_token):
    assert isinstance(customer_token, str) and len(customer_token) > 20


def test_me_returns_logged_in_customer(api, customer_token):
    r = api.get("/users/me", headers={"Authorization": f"Bearer {customer_token}"})
    assert r.status_code == 200
    assert r.json()["email"] == CUSTOMER_EMAIL


@pytest.mark.parametrize("password", ["wrong-password", ""])
def test_bad_login_is_rejected(api, password):
    r = api.post("/users/login", json={"email": CUSTOMER_EMAIL, "password": password})
    assert r.status_code in (401, 422)
    assert "access_token" not in r.json()


def test_me_without_token_is_unauthorised(api):
    assert api.get("/users/me").status_code == 401
