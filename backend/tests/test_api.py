from collections.abc import Generator
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed_database  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "test_serene.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=test_engine)

    with TestSessionLocal() as db:
        seed_database(db)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_catalog_seed_and_preview_access(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    books_res = client.get("/api/books")
    assert books_res.status_code == 200
    books = books_res.json()
    assert len(books) == 10

    slug = books[0]["slug"]
    cover_res = client.get(f"/api/covers/{slug}.svg")
    assert cover_res.status_code == 200
    assert "image/svg+xml" in cover_res.headers["content-type"]

    # Chapter 1 is free preview
    ch1 = client.get(f"/api/books/{slug}/chapters/1")
    assert ch1.status_code == 200
    assert ch1.json()["is_free_preview"] is True

    # Chapter 2 requires login & purchase
    ch2_unauth = client.get(f"/api/books/{slug}/chapters/2")
    assert ch2_unauth.status_code == 401


def test_auth_cart_pricing_checkout_and_reader_unlock(client: TestClient) -> None:
    # Register new reader
    reg = client.post(
        "/api/auth/register",
        json={"name": "Diya Nair", "email": "diya@example.com", "password": "Password!123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = _auth_header(token)

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={"name": "Diya", "email": "DIYA@example.com", "password": "Password!123"},
    )
    assert dup.status_code == 409

    # Pick a book with physical price < 49900 (Letters to a Quiet Morning: ₹399 physical, ₹179 digital)
    book_res = client.get("/api/books/letters-to-a-quiet-morning")
    assert book_res.status_code == 200
    book = book_res.json()
    book_id = book["id"]
    initial_stock = book["stock_quantity"]

    # Authenticated without purchase still cannot read chapter 2
    assert client.get(f"/api/books/{book['slug']}/chapters/2", headers=headers).status_code == 403

    # Add 1 physical + 1 digital to cart
    c1 = client.post("/api/cart/items", json={"book_id": book_id, "format": "physical", "quantity": 1}, headers=headers)
    assert c1.status_code == 201
    c2 = client.post("/api/cart/items", json={"book_id": book_id, "format": "digital", "quantity": 1}, headers=headers)
    assert c2.status_code == 201

    quote = c2.json()["quote"]
    assert quote["physical_subtotal_paise"] == 39900
    assert quote["digital_subtotal_paise"] == 17900
    assert quote["shipping_paise"] == 4900  # Under ₹499 physical threshold
    assert quote["gst_paise"] == round(17900 * 0.05)  # 5% GST on digital
    assert quote["total_paise"] == 39900 + 17900 + 4900 + round(17900 * 0.05)

    # Missing shipping address fails for physical order
    no_addr = client.post("/api/orders/checkout", json={"payment_provider": "sandbox"}, headers=headers)
    assert no_addr.status_code == 400

    shipping = {
        "name": "Diya Nair",
        "phone": "9876543210",
        "line1": "14 Banyan Lane",
        "line2": "Indiranagar",
        "city": "Bengaluru",
        "state": "Karnataka",
        "postal_code": "560038",
        "country": "India",
    }

    # Simulated decline preserves cart
    declined = client.post(
        "/api/orders/checkout",
        json={"payment_provider": "sandbox", "simulate_outcome": "decline", "shipping_address": shipping},
        headers=headers,
    )
    assert declined.status_code == 402
    assert len(client.get("/api/cart", headers=headers).json()["items"]) == 2

    # Successful sandbox checkout
    paid = client.post(
        "/api/orders/checkout",
        json={"payment_provider": "sandbox", "simulate_outcome": "success", "shipping_address": shipping},
        headers=headers,
    )
    assert paid.status_code == 201
    order = paid.json()["order"]
    assert order["payment_status"] == "paid"
    assert order["status"] == "confirmed"
    assert len(client.get("/api/cart", headers=headers).json()["items"]) == 0

    # Stock decremented
    updated_book = client.get(f"/api/books/{book['slug']}", headers=headers).json()
    assert updated_book["stock_quantity"] == initial_stock - 1
    assert updated_book["in_library"] is True

    # Chapter 2 is now unlocked!
    ch2 = client.get(f"/api/books/{book['slug']}/chapters/2", headers=headers)
    assert ch2.status_code == 200

    # Cannot buy duplicate digital copy
    dup_digital = client.post(
        "/api/cart/items",
        json={"book_id": book_id, "format": "digital", "quantity": 1},
        headers=headers,
    )
    assert dup_digital.status_code == 409

    # Wishlist, reading progress, bookmarks & reviews work
    wl = client.post(f"/api/wishlist/{book_id}/toggle", headers=headers)
    assert wl.status_code == 200 and wl.json()["in_wishlist"] is True

    prog = client.put(
        f"/api/progress/{book_id}",
        json={"current_chapter_number": 2, "scroll_percent": 45.5},
        headers=headers,
    )
    assert prog.status_code == 200
    assert prog.json()["current_chapter_number"] == 2

    bm = client.post(
        "/api/bookmarks",
        json={"book_id": book_id, "chapter_number": 2, "note": "Favorite verse", "excerpt": "Blue Stamp"},
        headers=headers,
    )
    assert bm.status_code == 201
    bm_id = bm.json()["id"]
    assert client.delete(f"/api/bookmarks/{bm_id}", headers=headers).status_code == 204


def test_admin_rbac_and_order_cancellation_restores_stock(client: TestClient) -> None:
    # Non-admin blocked
    reader_login = client.post(
        "/api/auth/login",
        json={"email": "reader@serenebook.in", "password": "SereneReader!2026"},
    )
    reader_headers = _auth_header(reader_login.json()["access_token"])
    assert client.get("/api/admin/stats", headers=reader_headers).status_code == 403

    # Reader buys 2 physical copies of The Stoic Gardener (₹479 * 2 = ₹958 >= ₹499 => free shipping!)
    book = client.get("/api/books/the-stoic-gardener").json()
    start_stock = book["stock_quantity"]
    client.post(
        "/api/cart/items",
        json={"book_id": book["id"], "format": "physical", "quantity": 2},
        headers=reader_headers,
    )
    cart_quote = client.get("/api/cart", headers=reader_headers).json()["quote"]
    assert cart_quote["shipping_paise"] == 0

    checkout_res = client.post(
        "/api/orders/checkout",
        json={
            "payment_provider": "sandbox",
            "shipping_address": {
                "name": "Aanya Sharma",
                "phone": "9988776655",
                "line1": "22 Rose Garden Road",
                "city": "Pune",
                "state": "Maharashtra",
                "postal_code": "411001",
                "country": "India",
            },
        },
        headers=reader_headers,
    )
    assert checkout_res.status_code == 201
    order_id = checkout_res.json()["order"]["id"]
    assert client.get("/api/books/the-stoic-gardener").json()["stock_quantity"] == start_stock - 2

    # Admin logs in and cancels order -> stock restored
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@serenebook.in", "password": "SereneAdmin!2026"},
    )
    admin_headers = _auth_header(admin_login.json()["access_token"])

    stats = client.get("/api/admin/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["total_books"] == 10

    cancel_res = client.patch(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "cancelled"},
        headers=admin_headers,
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"
    assert client.get("/api/books/the-stoic-gardener").json()["stock_quantity"] == start_stock

    # Admin creates new book & chapter
    new_book = client.post(
        "/api/admin/books",
        json={
            "slug": "bamboo-and-rain",
            "title": "Bamboo and Rain",
            "subtitle": "Meditations on Flexibility",
            "author": "Isha Kapoor",
            "description": "A serene field guide to bending without breaking during turbulent chapters of life.",
            "genre": "Mindfulness",
            "isbn": "978-81-94012-99-2",
            "language": "English",
            "page_count": 160,
            "published_year": 2026,
            "cover_palette": "moss",
            "physical_price_paise": 42000,
            "digital_price_paise": 19000,
            "stock_quantity": 15,
            "is_featured": False,
            "is_published": True,
        },
        headers=admin_headers,
    )
    assert new_book.status_code == 201
    new_book_id = new_book.json()["id"]

    new_ch = client.post(
        f"/api/admin/books/{new_book_id}/chapters",
        json={
            "chapter_number": 1,
            "title": "Hollow Core",
            "content_markdown": "## Rooted and Light\n\nBamboo bends in storm winds because its stem is uncluttered.",
            "reading_time_minutes": 5,
            "is_free_preview": True,
        },
        headers=admin_headers,
    )
    assert new_ch.status_code == 201
