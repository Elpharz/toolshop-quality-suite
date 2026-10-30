"""Shared fixtures for the Python/pytest API suite.

Same contract as src/config/env.ts: everything is overridable by environment variables,
and the fallback credentials are the PUBLIC demo accounts from the Toolshop README.
"""
import json
import os
from pathlib import Path

import pytest
import requests

API_URL = os.environ.get("API_URL", "https://api.practicesoftwaretesting.com").rstrip("/")
CUSTOMER_EMAIL = os.environ.get("CUSTOMER_EMAIL", "customer@practicesoftwaretesting.com")
CUSTOMER_PASSWORD = os.environ.get("CUSTOMER_PASSWORD", "welcome01")
SCHEMAS = Path(__file__).parent / "schemas"


class Api:
    def __init__(self, base: str):
        self.base = base
        self.s = requests.Session()
        self.s.headers["Accept"] = "application/json"

    def get(self, path, **kw):
        return self.s.get(f"{self.base}{path}", timeout=30, **kw)

    def post(self, path, **kw):
        return self.s.post(f"{self.base}{path}", timeout=30, **kw)


@pytest.fixture(scope="session")
def api():
    return Api(API_URL)


@pytest.fixture(scope="session")
def products_page1(api):
    r = api.get("/products", params={"page": 1})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="session")
def customer_token(api):
    r = api.post("/users/login", json={"email": CUSTOMER_EMAIL, "password": CUSTOMER_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def schema():
    def load(name):
        return json.loads((SCHEMAS / f"{name}.json").read_text())
    return load
