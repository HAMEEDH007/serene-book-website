from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import (
    Book,
    Bookmark,
    Chapter,
    LibraryEntry,
    ReadingProgress,
    User,
    WishlistItem,
)
from app.routers.books import _build_book_list_items
from app.schemas import (
    BookListItem,
    BookmarkCreate,
    BookmarkOut,
    LibraryItemOut,
    ReadingProgressOut,
    ReadingProgressUpdate,
    WishlistToggleResponse,
)
from app.security import get_current_user

router = APIRouter(prefix="/api", tags=["shelf"])


@router.get("/wishlist", response_model=list[BookListItem])
def get_wishlist(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> list[BookListItem]:
    wishlist_rows = db.scalars(
        select(WishlistItem)
        .options(selectinload(WishlistItem.book))
        .where(WishlistItem.user_id == current_user.id)
        .order_by(WishlistItem.created_at.desc())
    ).all()
    books = [row.book for row in wishlist_rows if row.book is not None and row.book.is_published]
    return _build_book_list_items(db, books, current_user)


@router.post("/wishlist/{book_id}/toggle", response_model=WishlistToggleResponse)
def toggle_wishlist(
    book_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> WishlistToggleResponse:
    book = db.scalar(select(Book).where(Book.id == book_id, Book.is_published.is_(True)))
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    existing = db.scalar(
        select(WishlistItem).where(
            WishlistItem.user_id == current_user.id,
            WishlistItem.book_id == book_id,
        )
    )
    if existing is not None:
        db.delete(existing)
        db.commit()
        return WishlistToggleResponse(book_id=book_id, in_wishlist=False)

    db.add(WishlistItem(user_id=current_user.id, book_id=book_id))
    db.commit()
    return WishlistToggleResponse(book_id=book_id, in_wishlist=True)


@router.get("/library", response_model=list[LibraryItemOut])
def get_library(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> list[LibraryItemOut]:
    entries = list(
        db.scalars(
            select(LibraryEntry)
            .options(selectinload(LibraryEntry.book))
            .where(LibraryEntry.user_id == current_user.id)
            .order_by(LibraryEntry.acquired_at.desc())
        ).all()
    )
    if not entries:
        return []

    book_ids = [entry.book_id for entry in entries]
    progress_rows = db.scalars(
        select(ReadingProgress).where(
            ReadingProgress.user_id == current_user.id,
            ReadingProgress.book_id.in_(book_ids),
        )
    ).all()
    progress_map = {p.book_id: p for p in progress_rows}

    chapter_counts = dict(
        db.execute(
            select(Chapter.book_id, func.count(Chapter.id))
            .where(Chapter.book_id.in_(book_ids))
            .group_by(Chapter.book_id)
        ).all()
    )

    result: list[LibraryItemOut] = []
    for entry in entries:
        book = entry.book
        if book is None:
            continue
        prog = progress_map.get(book.id)
        result.append(
            LibraryItemOut(
                book_id=book.id,
                slug=book.slug,
                title=book.title,
                subtitle=book.subtitle,
                author=book.author,
                genre=book.genre,
                cover_image=book.cover_image or f"/api/covers/{book.slug}.svg",
                cover_palette=book.cover_palette,
                chapter_count=int(chapter_counts.get(book.id, 0)),
                acquired_at=entry.acquired_at,
                current_chapter_number=prog.current_chapter_number if prog else 1,
                scroll_percent=prog.scroll_percent if prog else 0.0,
                last_read_at=prog.updated_at if prog else None,
            )
        )
    return result


@router.get("/progress/{book_id}", response_model=ReadingProgressOut | None)
def get_reading_progress(
    book_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> ReadingProgressOut | None:
    prog = db.scalar(
        select(ReadingProgress).where(
            ReadingProgress.user_id == current_user.id,
            ReadingProgress.book_id == book_id,
        )
    )
    if prog is None:
        return None
    return ReadingProgressOut(
        book_id=prog.book_id,
        current_chapter_number=prog.current_chapter_number,
        scroll_percent=prog.scroll_percent,
        updated_at=prog.updated_at,
    )


@router.put("/progress/{book_id}", response_model=ReadingProgressOut)
def update_reading_progress(
    book_id: int,
    payload: ReadingProgressUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> ReadingProgressOut:
    chapter = db.scalar(
        select(Chapter).where(
            Chapter.book_id == book_id,
            Chapter.chapter_number == payload.current_chapter_number,
        )
    )
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    if not chapter.is_free_preview and current_user.role != "admin":
        owns = db.scalar(
            select(LibraryEntry.id).where(
                LibraryEntry.user_id == current_user.id,
                LibraryEntry.book_id == book_id,
            )
        )
        if owns is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Purchase required to track paid chapters.")

    prog = db.scalar(
        select(ReadingProgress).where(
            ReadingProgress.user_id == current_user.id,
            ReadingProgress.book_id == book_id,
        )
    )
    if prog is None:
        prog = ReadingProgress(
            user_id=current_user.id,
            book_id=book_id,
            current_chapter_number=payload.current_chapter_number,
            scroll_percent=payload.scroll_percent,
        )
        db.add(prog)
    else:
        prog.current_chapter_number = payload.current_chapter_number
        prog.scroll_percent = payload.scroll_percent

    db.commit()
    db.refresh(prog)
    return ReadingProgressOut(
        book_id=prog.book_id,
        current_chapter_number=prog.current_chapter_number,
        scroll_percent=prog.scroll_percent,
        updated_at=prog.updated_at,
    )


@router.get("/bookmarks", response_model=list[BookmarkOut])
def list_bookmarks(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    book_id: int | None = Query(default=None),
) -> list[BookmarkOut]:
    stmt = select(Bookmark).where(Bookmark.user_id == current_user.id)
    if book_id is not None:
        stmt = stmt.where(Bookmark.book_id == book_id)
    rows = db.scalars(stmt.order_by(Bookmark.created_at.desc())).all()
    return [BookmarkOut.model_validate(row) for row in rows]


@router.post("/bookmarks", response_model=BookmarkOut, status_code=status.HTTP_201_CREATED)
def create_bookmark(
    payload: BookmarkCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> BookmarkOut:
    chapter = db.scalar(
        select(Chapter).where(
            Chapter.book_id == payload.book_id,
            Chapter.chapter_number == payload.chapter_number,
        )
    )
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    if not chapter.is_free_preview and current_user.role != "admin":
        owns = db.scalar(
            select(LibraryEntry.id).where(
                LibraryEntry.user_id == current_user.id,
                LibraryEntry.book_id == payload.book_id,
            )
        )
        if owns is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Purchase soft copy to bookmark paid chapters.")

    bm = Bookmark(
        user_id=current_user.id,
        book_id=payload.book_id,
        chapter_number=payload.chapter_number,
        note=payload.note.strip(),
        excerpt=payload.excerpt.strip(),
    )
    db.add(bm)
    db.commit()
    db.refresh(bm)
    return BookmarkOut.model_validate(bm)


@router.delete("/bookmarks/{bookmark_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bookmark(
    bookmark_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> None:
    bm = db.scalar(
        select(Bookmark).where(Bookmark.id == bookmark_id, Bookmark.user_id == current_user.id)
    )
    if bm is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bookmark not found.")
    db.delete(bm)
    db.commit()
