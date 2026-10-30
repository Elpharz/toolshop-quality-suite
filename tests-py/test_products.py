import pytest
from jsonschema import validate

UNKNOWN_ID = "01AAAAAAAAAAAAAAAAAAAAAAAA"


@pytest.mark.smoke
def test_product_page_matches_schema(products_page1, schema):
    validate(products_page1, schema("product-page"))
    for product in products_page1["data"]:
        validate(product, schema("product"))


def test_pagination_is_consistent(api, products_page1):
    page2 = api.get("/products", params={"page": 2}).json()
    p1 = products_page1
    assert p1["current_page"] == 1
    assert len(p1["data"]) == p1["per_page"]
    assert p1["last_page"] == -(-p1["total"] // p1["per_page"])
    assert page2["from"] == p1["per_page"] + 1
    assert not {p["id"] for p in p1["data"]} & {p["id"] for p in page2["data"]}


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_sort_by_price(api, direction):
    prices = [p["price"] for p in api.get("/products", params={"sort": f"price,{direction}"}).json()["data"]]
    assert prices == sorted(prices, reverse=(direction == "desc"))


@pytest.mark.parametrize("low,high", [(1, 10), (10, 20), (20, 100)])
def test_between_price_filter(api, low, high):
    body = api.get("/products", params={"between": f"price,{low},{high}"}).json()
    for product in body["data"]:
        assert low <= product["price"] <= high


def test_category_filter(api, products_page1):
    category_id = products_page1["data"][0]["category"]["id"]
    body = api.get("/products", params={"by_category": category_id}).json()
    assert body["total"] > 0
    assert all(p["category"]["id"] == category_id for p in body["data"])


def test_product_detail_matches_list_entry(api, products_page1, schema):
    listed = products_page1["data"][0]
    detail = api.get(f"/products/{listed['id']}").json()
    validate(detail, schema("product"))
    for key in ("id", "name", "price"):
        assert detail[key] == listed[key]


def test_unknown_product_returns_404(api):
    r = api.get(f"/products/{UNKNOWN_ID}")
    assert r.status_code == 404
    assert r.json() == {"message": "Requested item not found"}


@pytest.mark.parametrize("term", ["pliers", "hammer", "saw"])
def test_search_returns_only_matches(api, term):
    data = api.get("/products/search", params={"q": term}).json()["data"]
    assert data, f"no results for {term}"
    assert all(term in p["name"].lower() for p in data)
