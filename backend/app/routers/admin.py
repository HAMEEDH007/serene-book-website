from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Book, Chapter, Order, User
from app.routers.books import _build_book_list_items
from app.schemas import (
    AdminBookUpsert,
    AdminChapterUpsert,
    AdminOrderStatusUpdate,
    AdminStatsOut,
    BookListItem,
    ChapterDetail,
    OrderOut,
)
from app.security import require_admin

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/stats", response_model=AdminStatsOut)
def get_admin_stats(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> AdminStatsOut:
    total_books = int(db.scalar(select(func.count(Book.id))) or 0)
    total_orders = int(db.scalar(select(func.count(Order.id))) or 0)
    total_users = int(db.scalar(select(func.count(User.id))) or 0)
    paid_revenue = int(
        db.scalar(select(func.coalesce(func.sum(Order.total_paise), 0)).where(Order.payment_status == "paid")) or 0
    )
    low_stock_books = int(db.scalar(select(func.count(Book.id)).where(Book.stock_quantity <= 5)) or 0)
    pending_physical_orders = int(
        db.scalar(
            select(func.count(Order.id)).where(
                Order.has_physical_items.is_(True),
                Order.status.in_(["confirmed", "processing"]),
            )
        )
        or 0
    )
    return AdminStatsOut(
        total_books=total_books,
        total_orders=total_orders,
        total_users=total_users,
        paid_revenue_paise=paid_revenue,
        low_stock_books=low_stock_books,
        pending_physical_orders=pending_physical_orders,
    )


@router.get("/books", response_model=list[BookListItem])
def admin_list_books(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> list[BookListItem]:
    books = list(db.scalars(select(Book).order_by(Book.id.desc())).all())
    return _build_book_list_items(db, books, admin)


@router.post("/books", response_model=BookListItem, status_code=status.HTTP_201_CREATED)
def admin_create_book(
    payload: AdminBookUpsert,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> BookListItem:
    existing = db.scalar(select(Book).where(Book.slug == payload.slug))
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A book with this slug already exists.")

    book = Book(
        slug=payload.slug,
        title=payload.title.strip(),
        subtitle=payload.subtitle.strip(),
        author=payload.author.strip(),
        description=payload.description.strip(),
        genre=payload.genre.strip(),
        isbn=payload.isbn.strip(),
        language=payload.language.strip(),
        page_count=payload.page_count,
        published_year=payload.published_year,
        cover_palette=payload.cover_palette.strip(),
        cover_image=f"/api/covers/{payload.slug}.svg",
        physical_price_paise=payload.physical_price_paise,
        digital_price_paise=payload.digital_price_paise,
        stock_quantity=payload.stock_quantity,
        is_featured=payload.is_featured,
        is_published=payload.is_published,
    )
    db.add(book)
    db.commit()
    db.refresh(book)
    return _build_book_list_items(db, [book], admin)[0]


@router.put("/books/{book_id}", response_model=BookListItem)
def admin_update_book(
    book_id: int,
    payload: AdminBookUpsert,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> BookListItem:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    slug_conflict = db.scalar(select(Book).where(Book.slug == payload.slug, Book.id != book_id))
    if slug_conflict is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug already used by another book.")

    book.slug = payload.slug
    book.title = payload.title.strip()
    book.subtitle = payload.subtitle.strip()
    book.author = payload.author.strip()
    book.description = payload.description.strip()
    book.genre = payload.genre.strip()
    book.isbn = payload.isbn.strip()
    book.language = payload.language.strip()
    book.page_count = payload.page_count
    book.published_year = payload.published_year
    book.cover_palette = payload.cover_palette.strip()
    book.cover_image = f"/api/covers/{payload.slug}.svg"
    book.physical_price_paise = payload.physical_price_paise
    book.digital_price_paise = payload.digital_price_paise
    book.stock_quantity = payload.stock_quantity
    book.is_featured = payload.is_featured
    book.is_published = payload.is_published

    db.commit()
    db.refresh(book)
    return _build_book_list_items(db, [book], admin)[0]


@router.delete("/books/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_book(
    book_id: int,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> None:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    db.delete(book)
    db.commit()


@router.get("/books/{book_id}/chapters", response_model=list[ChapterDetail])
def admin_list_chapters(
    book_id: int,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> list[ChapterDetail]:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    chapters = db.scalars(
        select(Chapter).where(Chapter.book_id == book_id).order_by(Chapter.chapter_number.asc())
    ).all()
    return [
        ChapterDetail(
            id=ch.id,
            book_id=ch.book_id,
            chapter_number=ch.chapter_number,
            title=ch.title,
            content_markdown=ch.content_markdown,
            reading_time_minutes=ch.reading_time_minutes,
            is_free_preview=ch.is_free_preview,
        )
        for ch in chapters
    ]


@router.post("/books/{book_id}/chapters", response_model=ChapterDetail, status_code=status.HTTP_201_CREATED)
def admin_create_chapter(
    book_id: int,
    payload: AdminChapterUpsert,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> ChapterDetail:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    dup = db.scalar(
        select(Chapter).where(Chapter.book_id == book_id, Chapter.chapter_number == payload.chapter_number)
    )
    if dup is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Chapter number already exists for this book.")

    ch = Chapter(
        book_id=book_id,
        chapter_number=payload.chapter_number,
        title=payload.title.strip(),
        content_markdown=payload.content_markdown.strip(),
        reading_time_minutes=payload.reading_time_minutes,
        is_free_preview=payload.is_free_preview,
    )
    db.add(ch)
    db.commit()
    db.refresh(ch)
    return ChapterDetail(
        id=ch.id,
        book_id=ch.book_id,
        chapter_number=ch.chapter_number,
        title=ch.title,
        content_markdown=ch.content_markdown,
        reading_time_minutes=ch.reading_time_minutes,
        is_free_preview=ch.is_free_preview,
    )


@router.put("/chapters/{chapter_id}", response_model=ChapterDetail)
def admin_update_chapter(
    chapter_id: int,
    payload: AdminChapterUpsert,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> ChapterDetail:
    ch = db.get(Chapter, chapter_id)
    if ch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    dup = db.scalar(
        select(Chapter).where(
            Chapter.book_id == ch.book_id,
            Chapter.chapter_number == payload.chapter_number,
            Chapter.id != chapter_id,
        )
    )
    if dup is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Another chapter already uses that number.")

    ch.chapter_number = payload.chapter_number
    ch.title = payload.title.strip()
    ch.content_markdown = payload.content_markdown.strip()
    ch.reading_time_minutes = payload.reading_time_minutes
    ch.is_free_preview = payload.is_free_preview
    db.commit()
    db.refresh(ch)
    return ChapterDetail(
        id=ch.id,
        book_id=ch.book_id,
        chapter_number=ch.chapter_number,
        title=ch.title,
        content_markdown=ch.content_markdown,
        reading_time_minutes=ch.reading_time_minutes,
        is_free_preview=ch.is_free_preview,
    )


@router.delete("/chapters/{chapter_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_chapter(
    chapter_id: int,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> None:
    ch = db.get(Chapter, chapter_id)
    if ch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")
    db.delete(ch)
    db.commit()


@router.get("/orders", response_model=list[OrderOut])
def admin_list_orders(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> list[OrderOut]:
    orders = db.scalars(
        select(Order).options(selectinload(Order.items)).order_by(Order.created_at.desc())
    ).all()
    return [OrderOut.model_validate(o) for o in orders]


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def admin_update_order_status(
    order_id: int,
    payload: AdminOrderStatusUpdate,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> OrderOut:
    order = db.scalar(
        select(Order).options(selectinload(Order.items)).where(Order.id == order_id)
    )
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    previous_status = order.status
    if payload.status == "cancelled" and previous_status != "cancelled" and order.payment_status == "paid":
        for item in order.items:
            if item.format == "physical" and item.book_id is not None:
                book = db.get(Book, item.book_id)
                if book is not None:
                    book.stock_quantity += item.quantity

    order.status = payload.status
    db.commit()
    db.refresh(order)
    return OrderOut.model_validate(order)
