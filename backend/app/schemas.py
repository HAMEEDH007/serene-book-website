from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth ---
class UserRegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# --- Books & Chapters ---
class ChapterSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    chapter_number: int
    title: str
    reading_time_minutes: int
    is_free_preview: bool
    is_unlocked: bool = False


class ChapterDetail(BaseModel):
    id: int
    book_id: int
    chapter_number: int
    title: str
    content_markdown: str
    reading_time_minutes: int
    is_free_preview: bool


class BookListItem(BaseModel):
    id: int
    slug: str
    title: str
    subtitle: str
    author: str
    description: str
    genre: str
    language: str
    page_count: int
    published_year: int
    cover_image: str
    cover_palette: str
    physical_price_paise: int
    digital_price_paise: int
    stock_quantity: int
    is_featured: bool
    is_published: bool
    average_rating: float
    review_count: int
    chapter_count: int
    in_wishlist: bool = False
    in_library: bool = False


class ReviewOut(BaseModel):
    id: int
    user_id: int
    user_name: str
    rating: int
    title: str
    comment: str
    created_at: datetime


class BookDetail(BookListItem):
    isbn: str
    chapters: list[ChapterSummary]
    reviews: list[ReviewOut]


class ReviewCreateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str = Field(default="", max_length=120)
    comment: str = Field(min_length=3, max_length=2000)


# --- Shelf, Progress & Bookmarks ---
class WishlistToggleResponse(BaseModel):
    book_id: int
    in_wishlist: bool


class LibraryItemOut(BaseModel):
    book_id: int
    slug: str
    title: str
    subtitle: str
    author: str
    genre: str
    cover_image: str
    cover_palette: str
    chapter_count: int
    acquired_at: datetime
    current_chapter_number: int
    scroll_percent: float
    last_read_at: datetime | None


class ReadingProgressUpdate(BaseModel):
    current_chapter_number: int = Field(ge=1)
    scroll_percent: float = Field(ge=0.0, le=100.0)


class ReadingProgressOut(BaseModel):
    book_id: int
    current_chapter_number: int
    scroll_percent: float
    updated_at: datetime


class BookmarkCreate(BaseModel):
    book_id: int
    chapter_number: int = Field(ge=1)
    note: str = Field(default="", max_length=400)
    excerpt: str = Field(default="", max_length=300)


class BookmarkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    book_id: int
    chapter_number: int
    note: str
    excerpt: str
    created_at: datetime


# --- Cart & Quote ---
class CartItemAddRequest(BaseModel):
    book_id: int
    format: Literal["physical", "digital"]
    quantity: int = Field(default=1, ge=1, le=20)


class CartItemUpdateRequest(BaseModel):
    quantity: int = Field(ge=1, le=20)


class CartGuestMergeItem(BaseModel):
    book_id: int
    format: Literal["physical", "digital"]
    quantity: int = Field(default=1, ge=1, le=20)


class CartMergeRequest(BaseModel):
    items: list[CartGuestMergeItem]


class CartItemOut(BaseModel):
    id: int
    book_id: int
    slug: str
    title: str
    author: str
    cover_image: str
    format: Literal["physical", "digital"]
    quantity: int
    unit_price_paise: int
    line_total_paise: int
    stock_quantity: int


class CartQuoteOut(BaseModel):
    physical_subtotal_paise: int
    digital_subtotal_paise: int
    subtotal_paise: int
    shipping_paise: int
    gst_paise: int
    total_paise: int
    has_physical_items: bool
    has_digital_items: bool
    free_shipping_remaining_paise: int


class CartResponse(BaseModel):
    items: list[CartItemOut]
    quote: CartQuoteOut
    stripe_enabled: bool


# --- Checkout & Orders ---
class ShippingAddressInput(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=30)
    line1: str = Field(min_length=3, max_length=255)
    line2: str = Field(default="", max_length=255)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=4, max_length=20)
    country: str = Field(default="India", min_length=2, max_length=80)


class CheckoutRequest(BaseModel):
    payment_provider: Literal["sandbox", "stripe"] = "sandbox"
    simulate_outcome: Literal["success", "decline"] = "success"
    shipping_address: ShippingAddressInput | None = None


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    book_id: int | None
    book_slug_snapshot: str
    book_title_snapshot: str
    book_author_snapshot: str
    format: str
    quantity: int
    unit_price_paise: int
    line_total_paise: int


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    status: str
    payment_provider: str
    payment_status: str
    payment_reference: str
    has_physical_items: bool
    has_digital_items: bool
    subtotal_paise: int
    shipping_paise: int
    gst_paise: int
    total_paise: int
    shipping_name: str | None
    shipping_phone: str | None
    shipping_line1: str | None
    shipping_line2: str | None
    shipping_city: str | None
    shipping_state: str | None
    shipping_postal_code: str | None
    shipping_country: str | None
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemOut]


class CheckoutResponse(BaseModel):
    order: OrderOut
    redirect_url: str | None = None
    message: str


class StripeVerifyRequest(BaseModel):
    session_id: str = Field(min_length=5)


# --- Admin ---
class AdminBookUpsert(BaseModel):
    slug: str = Field(min_length=2, max_length=160, pattern=r"^[a-z0-9-]+$")
    title: str = Field(min_length=2, max_length=200)
    subtitle: str = Field(default="", max_length=255)
    author: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=10)
    genre: str = Field(min_length=2, max_length=80)
    isbn: str = Field(default="", max_length=32)
    language: str = Field(default="English", max_length=60)
    page_count: int = Field(default=180, ge=1)
    published_year: int = Field(default=2026, ge=1400, le=2100)
    cover_palette: str = Field(default="sage", max_length=80)
    physical_price_paise: int = Field(ge=0)
    digital_price_paise: int = Field(ge=0)
    stock_quantity: int = Field(ge=0)
    is_featured: bool = False
    is_published: bool = True


class AdminChapterUpsert(BaseModel):
    chapter_number: int = Field(ge=1)
    title: str = Field(min_length=2, max_length=200)
    content_markdown: str = Field(min_length=10)
    reading_time_minutes: int = Field(default=6, ge=1, le=240)
    is_free_preview: bool = False


class AdminOrderStatusUpdate(BaseModel):
    status: Literal["confirmed", "processing", "shipped", "delivered", "cancelled"]


class AdminStatsOut(BaseModel):
    total_books: int
    total_orders: int
    total_users: int
    paid_revenue_paise: int
    low_stock_books: int
    pending_physical_orders: int
