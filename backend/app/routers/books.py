from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Book, Chapter, LibraryEntry, Review, User, WishlistItem
from app.schemas import (
    BookDetail,
    BookListItem,
    ChapterDetail,
    ChapterSummary,
    ReviewCreateRequest,
    ReviewOut,
)
from app.security import get_current_user, get_optional_user

router = APIRouter(prefix="/api/books", tags=["books"])


def _build_book_list_items(
    db: Session,
    books: list[Book],
    user: User | None,
) -> list[BookListItem]:
    if not books:
        return []
    book_ids = [b.id for b in books]

    rating_rows = db.execute(
        select(
            Review.book_id,
            func.avg(Review.rating),
            func.count(Review.id),
        )
        .where(Review.book_id.in_(book_ids))
        .group_by(Review.book_id)
    ).all()
    rating_map = {
        row[0]: (round(float(row[1]), 1), int(row[2]))
        for row in rating_rows
    }

    chapter_rows = db.execute(
        select(Chapter.book_id, func.count(Chapter.id))
        .where(Chapter.book_id.in_(book_ids))
        .group_by(Chapter.book_id)
    ).all()
    chapter_map = {row[0]: int(row[1]) for row in chapter_rows}

    wishlist_ids: set[int] = set()
    library_ids: set[int] = set()
    if user is not None:
        wishlist_ids = set(
            db.scalars(
                select(WishlistItem.book_id).where(
                    WishlistItem.user_id == user.id,
                    WishlistItem.book_id.in_(book_ids),
                )
            ).all()
        )
        library_ids = set(
            db.scalars(
                select(LibraryEntry.book_id).where(
                    LibraryEntry.user_id == user.id,
                    LibraryEntry.book_id.in_(book_ids),
                )
            ).all()
        )

    result: list[BookListItem] = []
    for book in books:
        avg_rating, rev_count = rating_map.get(book.id, (0.0, 0))
        result.append(
            BookListItem(
                id=book.id,
                slug=book.slug,
                title=book.title,
                subtitle=book.subtitle,
                author=book.author,
                description=book.description,
                genre=book.genre,
                language=book.language,
                page_count=book.page_count,
                published_year=book.published_year,
                cover_image=book.cover_image or f"/api/covers/{book.slug}.svg",
                cover_palette=book.cover_palette,
                physical_price_paise=book.physical_price_paise,
                digital_price_paise=book.digital_price_paise,
                stock_quantity=book.stock_quantity,
                is_featured=book.is_featured,
                is_published=book.is_published,
                average_rating=avg_rating,
                review_count=rev_count,
                chapter_count=chapter_map.get(book.id, 0),
                in_wishlist=book.id in wishlist_ids,
                in_library=book.id in library_ids,
            )
        )
    return result


@router.get("/genres", response_model=list[str])
def list_genres(db: Annotated[Session, Depends(get_db)]) -> list[str]:
    genres = db.scalars(
        select(Book.genre)
        .where(Book.is_published.is_(True))
        .distinct()
        .order_by(Book.genre.asc())
    ).all()
    return list(genres)


@router.get("", response_model=list[BookListItem])
def list_books(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_user)],
    q: str | None = Query(default=None),
    genre: str | None = Query(default=None),
    format_filter: str = Query(default="all", alias="format"),
    min_price_paise: int | None = Query(default=None, ge=0),
    max_price_paise: int | None = Query(default=None, ge=0),
    featured: bool | None = Query(default=None),
    sort: str = Query(default="featured"),
) -> list[BookListItem]:
    stmt = select(Book).where(Book.is_published.is_(True))

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Book.title.ilike(pattern),
                Book.subtitle.ilike(pattern),
                Book.author.ilike(pattern),
                Book.genre.ilike(pattern),
                Book.description.ilike(pattern),
            )
        )

    if genre and genre.strip() and genre.strip().lower() != "all":
        stmt = stmt.where(func.lower(Book.genre) == genre.strip().lower())

    if format_filter == "physical":
        stmt = stmt.where(Book.physical_price_paise > 0, Book.stock_quantity > 0)
    elif format_filter == "digital":
        stmt = stmt.where(Book.digital_price_paise > 0)

    if min_price_paise is not None:
        stmt = stmt.where(
            or_(
                Book.digital_price_paise >= min_price_paise,
                Book.physical_price_paise >= min_price_paise,
            )
        )
    if max_price_paise is not None:
        stmt = stmt.where(
            or_(
                Book.digital_price_paise <= max_price_paise,
                Book.physical_price_paise <= max_price_paise,
            )
        )

    if featured is not None:
        stmt = stmt.where(Book.is_featured.is_(featured))

    books = list(db.scalars(stmt).all())
    items = _build_book_list_items(db, books, current_user)

    if sort == "price_asc":
        items.sort(key=lambda b: b.digital_price_paise)
    elif sort == "price_desc":
        items.sort(key=lambda b: b.digital_price_paise, reverse=True)
    elif sort == "rating":
        items.sort(key=lambda b: (b.average_rating, b.review_count), reverse=True)
    elif sort == "newest":
        items.sort(key=lambda b: (b.published_year, b.id), reverse=True)
    else:
        items.sort(key=lambda b: (b.is_featured, b.average_rating, b.id), reverse=True)

    return items


@router.get("/{slug}", response_model=BookDetail)
def get_book_detail(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_user)],
) -> BookDetail:
    book = db.scalar(
        select(Book)
        .options(selectinload(Book.chapters), selectinload(Book.reviews).selectinload(Review.user))
        .where(Book.slug == slug, Book.is_published.is_(True))
    )
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    base_item = _build_book_list_items(db, [book], current_user)[0]
    owns_digital = base_item.in_library or (current_user is not None and current_user.role == "admin")

    chapters_out = [
        ChapterSummary(
            id=ch.id,
            chapter_number=ch.chapter_number,
            title=ch.title,
            reading_time_minutes=ch.reading_time_minutes,
            is_free_preview=ch.is_free_preview,
            is_unlocked=ch.is_free_preview or owns_digital,
        )
        for ch in sorted(book.chapters, key=lambda c: c.chapter_number)
    ]

    reviews_out = [
        ReviewOut(
            id=rev.id,
            user_id=rev.user_id,
            user_name=rev.user.name,
            rating=rev.rating,
            title=rev.title,
            comment=rev.comment,
            created_at=rev.created_at,
        )
        for rev in sorted(book.reviews, key=lambda r: r.created_at, reverse=True)
    ]

    return BookDetail(
        **base_item.model_dump(),
        isbn=book.isbn,
        chapters=chapters_out,
        reviews=reviews_out,
    )


@router.get("/{slug}/chapters", response_model=list[ChapterSummary])
def get_book_chapters(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_user)],
) -> list[ChapterSummary]:
    book = db.scalar(
        select(Book).options(selectinload(Book.chapters)).where(Book.slug == slug, Book.is_published.is_(True))
    )
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    owns_digital = False
    if current_user is not None:
        if current_user.role == "admin":
            owns_digital = True
        else:
            owns_digital = (
                db.scalar(
                    select(LibraryEntry.id).where(
                        LibraryEntry.user_id == current_user.id,
                        LibraryEntry.book_id == book.id,
                    )
                )
                is not None
            )

    return [
        ChapterSummary(
            id=ch.id,
            chapter_number=ch.chapter_number,
            title=ch.title,
            reading_time_minutes=ch.reading_time_minutes,
            is_free_preview=ch.is_free_preview,
            is_unlocked=ch.is_free_preview or owns_digital,
        )
        for ch in sorted(book.chapters, key=lambda c: c.chapter_number)
    ]


@router.get("/{slug}/chapters/{chapter_number}", response_model=ChapterDetail)
def read_chapter(
    slug: str,
    chapter_number: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_user)],
) -> ChapterDetail:
    book = db.scalar(select(Book).where(Book.slug == slug, Book.is_published.is_(True)))
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    chapter = db.scalar(
        select(Chapter).where(
            Chapter.book_id == book.id,
            Chapter.chapter_number == chapter_number,
        )
    )
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    if not chapter.is_free_preview:
        if current_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sign in and purchase the soft copy to read this chapter.",
            )
        if current_user.role != "admin":
            owns_digital = (
                db.scalar(
                    select(LibraryEntry.id).where(
                        LibraryEntry.user_id == current_user.id,
                        LibraryEntry.book_id == book.id,
                    )
                )
                is not None
            )
            if not owns_digital:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Purchase the soft copy of this book to unlock full chapters.",
                )

    return ChapterDetail(
        id=chapter.id,
        book_id=chapter.book_id,
        chapter_number=chapter.chapter_number,
        title=chapter.title,
        content_markdown=chapter.content_markdown,
        reading_time_minutes=chapter.reading_time_minutes,
        is_free_preview=chapter.is_free_preview,
    )


@router.post("/{slug}/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def upsert_review(
    slug: str,
    payload: ReviewCreateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> ReviewOut:
    book = db.scalar(select(Book).where(Book.slug == slug, Book.is_published.is_(True)))
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    review = db.scalar(
        select(Review).where(Review.user_id == current_user.id, Review.book_id == book.id)
    )
    if review is None:
        review = Review(
            user_id=current_user.id,
            book_id=book.id,
            rating=payload.rating,
            title=payload.title.strip(),
            comment=payload.comment.strip(),
        )
        db.add(review)
    else:
        review.rating = payload.rating
        review.title = payload.title.strip()
        review.comment = payload.comment.strip()

    db.commit()
    db.refresh(review)
    return ReviewOut(
        id=review.id,
        user_id=current_user.id,
        user_name=current_user.name,
        rating=review.rating,
        title=review.title,
        comment=review.comment,
        created_at=review.created_at,
    )
