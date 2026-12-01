from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.database import get_db
from app.models import Book, CartItem, LibraryEntry, User
from app.pricing import QuoteItem, calculate_order_totals
from app.schemas import (
    CartItemAddRequest,
    CartItemOut,
    CartItemUpdateRequest,
    CartMergeRequest,
    CartQuoteOut,
    CartResponse,
)
from app.security import get_current_user

router = APIRouter(prefix="/api/cart", tags=["cart"])


def build_cart_response(db: Session, user_id: int) -> CartResponse:
    rows = list(
        db.scalars(
            select(CartItem)
            .options(selectinload(CartItem.book))
            .where(CartItem.user_id == user_id)
            .order_by(CartItem.created_at.asc())
        ).all()
    )

    items_out: list[CartItemOut] = []
    quote_items: list[QuoteItem] = []

    for row in rows:
        book = row.book
        if book is None or not book.is_published:
            continue
        unit_price = book.physical_price_paise if row.format == "physical" else book.digital_price_paise
        qty = 1 if row.format == "digital" else row.quantity
        line_total = unit_price * qty
        quote_items.append(QuoteItem(format=row.format, quantity=qty, unit_price_paise=unit_price))
        items_out.append(
            CartItemOut(
                id=row.id,
                book_id=book.id,
                slug=book.slug,
                title=book.title,
                author=book.author,
                cover_image=book.cover_image or f"/api/covers/{book.slug}.svg",
                format=row.format,  # type: ignore[arg-type]
                quantity=qty,
                unit_price_paise=unit_price,
                line_total_paise=line_total,
                stock_quantity=book.stock_quantity,
            )
        )

    quote = calculate_order_totals(quote_items)
    settings = get_settings()
    return CartResponse(
        items=items_out,
        quote=CartQuoteOut(**quote.__dict__),
        stripe_enabled=settings.stripe_enabled,
    )


@router.get("", response_model=CartResponse)
def get_cart(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CartResponse:
    return build_cart_response(db, current_user.id)


@router.post("/items", response_model=CartResponse, status_code=status.HTTP_201_CREATED)
def add_cart_item(
    payload: CartItemAddRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CartResponse:
    book = db.scalar(select(Book).where(Book.id == payload.book_id, Book.is_published.is_(True)))
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    if payload.format == "digital":
        already_owned = db.scalar(
            select(LibraryEntry.id).where(
                LibraryEntry.user_id == current_user.id,
                LibraryEntry.book_id == book.id,
            )
        )
        if already_owned is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You already own the soft copy of this book in My Library.",
            )

    existing = db.scalar(
        select(CartItem).where(
            CartItem.user_id == current_user.id,
            CartItem.book_id == book.id,
            CartItem.format == payload.format,
        )
    )

    if payload.format == "digital":
        if existing is None:
            db.add(CartItem(user_id=current_user.id, book_id=book.id, format="digital", quantity=1))
    else:
        new_qty = payload.quantity if existing is None else existing.quantity + payload.quantity
        if book.stock_quantity <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Physical edition is currently out of stock.")
        if new_qty > book.stock_quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Only {book.stock_quantity} physical copies remaining in stock.",
            )
        if existing is None:
            db.add(CartItem(user_id=current_user.id, book_id=book.id, format="physical", quantity=new_qty))
        else:
            existing.quantity = new_qty

    db.commit()
    return build_cart_response(db, current_user.id)


@router.patch("/items/{item_id}", response_model=CartResponse)
def update_cart_item(
    item_id: int,
    payload: CartItemUpdateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CartResponse:
    item = db.scalar(
        select(CartItem)
        .options(selectinload(CartItem.book))
        .where(CartItem.id == item_id, CartItem.user_id == current_user.id)
    )
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")

    if item.format == "digital":
        item.quantity = 1
    else:
        if item.book is None or payload.quantity > item.book.stock_quantity:
            avail = item.book.stock_quantity if item.book else 0
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Only {avail} physical copies remaining in stock.",
            )
        item.quantity = payload.quantity

    db.commit()
    return build_cart_response(db, current_user.id)


@router.delete("/items/{item_id}", response_model=CartResponse)
def delete_cart_item(
    item_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CartResponse:
    item = db.scalar(select(CartItem).where(CartItem.id == item_id, CartItem.user_id == current_user.id))
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")
    db.delete(item)
    db.commit()
    return build_cart_response(db, current_user.id)


@router.delete("", response_model=CartResponse)
def clear_cart(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CartResponse:
    db.execute(delete(CartItem).where(CartItem.user_id == current_user.id))
    db.commit()
    return build_cart_response(db, current_user.id)


@router.post("/merge", response_model=CartResponse)
def merge_guest_cart(
    payload: CartMergeRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CartResponse:
    """Merge guest local-storage cart items into authenticated user's DB cart."""
    for entry in payload.items:
        book = db.scalar(select(Book).where(Book.id == entry.book_id, Book.is_published.is_(True)))
        if book is None:
            continue

        if entry.format == "digital":
            already_owned = db.scalar(
                select(LibraryEntry.id).where(
                    LibraryEntry.user_id == current_user.id,
                    LibraryEntry.book_id == book.id,
                )
            )
            if already_owned is not None:
                continue
            existing = db.scalar(
                select(CartItem).where(
                    CartItem.user_id == current_user.id,
                    CartItem.book_id == book.id,
                    CartItem.format == "digital",
                )
            )
            if existing is None:
                db.add(CartItem(user_id=current_user.id, book_id=book.id, format="digital", quantity=1))
        else:
            if book.stock_quantity <= 0:
                continue
            existing = db.scalar(
                select(CartItem).where(
                    CartItem.user_id == current_user.id,
                    CartItem.book_id == book.id,
                    CartItem.format == "physical",
                )
            )
            desired = entry.quantity if existing is None else existing.quantity + entry.quantity
            clamped = min(desired, book.stock_quantity)
            if clamped < 1:
                continue
            if existing is None:
                db.add(CartItem(user_id=current_user.id, book_id=book.id, format="physical", quantity=clamped))
            else:
                existing.quantity = clamped

    db.commit()
    return build_cart_response(db, current_user.id)
