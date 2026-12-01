from datetime import datetime, timezone
from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.database import get_db
from app.models import Book, CartItem, LibraryEntry, Order, OrderItem, User
from app.pricing import QuoteItem, calculate_order_totals
from app.schemas import CheckoutRequest, CheckoutResponse, OrderOut, StripeVerifyRequest
from app.security import get_current_user
from app.services.payment import (
    initiate_sandbox_payment,
    initiate_stripe_checkout,
    retrieve_stripe_session,
)

router = APIRouter(prefix="/api", tags=["orders"])


def _generate_order_number() -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"SB-{stamp}-{suffix}"


def fulfill_paid_order(db: Session, order: Order, payment_reference: str | None = None) -> None:
    """Idempotently mark an order paid, decrement physical stock, grant soft copies, and clear cart."""
    if order.payment_status == "paid":
        return

    for item in order.items:
        if item.book_id is None:
            continue
        book = db.get(Book, item.book_id)
        if book is None:
            continue
        if item.format == "physical":
            if book.stock_quantity < item.quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Insufficient stock for '{book.title}'.",
                )
            book.stock_quantity -= item.quantity
        elif item.format == "digital":
            existing_lib = db.scalar(
                select(LibraryEntry).where(
                    LibraryEntry.user_id == order.user_id,
                    LibraryEntry.book_id == book.id,
                )
            )
            if existing_lib is None:
                db.add(LibraryEntry(user_id=order.user_id, book_id=book.id, order_id=order.id))

    if payment_reference:
        order.payment_reference = payment_reference
    order.payment_status = "paid"
    order.status = "confirmed" if order.has_physical_items else "delivered"

    db.execute(delete(CartItem).where(CartItem.user_id == order.user_id))


@router.get("/orders", response_model=list[OrderOut])
def list_my_orders(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> list[OrderOut]:
    orders = db.scalars(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
    ).all()
    return [OrderOut.model_validate(o) for o in orders]


@router.get("/orders/{order_number}", response_model=OrderOut)
def get_order_detail(
    order_number: str,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> OrderOut:
    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.order_number == order_number)
    )
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return OrderOut.model_validate(order)


@router.post("/orders/checkout", response_model=CheckoutResponse, status_code=status.HTTP_201_CREATED)
def checkout(
    payload: CheckoutRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CheckoutResponse:
    cart_rows = list(
        db.scalars(
            select(CartItem)
            .options(selectinload(CartItem.book))
            .where(CartItem.user_id == current_user.id)
        ).all()
    )
    if not cart_rows:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your cart is empty.")

    quote_items: list[QuoteItem] = []
    order_items_to_create: list[OrderItem] = []

    for row in cart_rows:
        book = row.book
        if book is None or not book.is_published:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="One or more books are no longer available.")

        if row.format == "physical":
            if book.stock_quantity < row.quantity:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Only {book.stock_quantity} copies of '{book.title}' are in stock.",
                )
            unit_price = book.physical_price_paise
            qty = row.quantity
        else:
            already_owned = db.scalar(
                select(LibraryEntry.id).where(
                    LibraryEntry.user_id == current_user.id,
                    LibraryEntry.book_id == book.id,
                )
            )
            if already_owned is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"You already own the soft copy of '{book.title}'. Remove it from cart to continue.",
                )
            unit_price = book.digital_price_paise
            qty = 1

        line_total = unit_price * qty
        quote_items.append(QuoteItem(format=row.format, quantity=qty, unit_price_paise=unit_price))
        order_items_to_create.append(
            OrderItem(
                book_id=book.id,
                book_slug_snapshot=book.slug,
                book_title_snapshot=book.title,
                book_author_snapshot=book.author,
                format=row.format,
                quantity=qty,
                unit_price_paise=unit_price,
                line_total_paise=line_total,
            )
        )

    quote = calculate_order_totals(quote_items)
    if quote.has_physical_items and payload.shipping_address is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Shipping address is required for orders containing physical books.",
        )

    addr = payload.shipping_address
    order = Order(
        order_number=_generate_order_number(),
        user_id=current_user.id,
        status="awaiting_payment",
        payment_provider=payload.payment_provider,
        payment_status="pending",
        payment_reference="",
        has_physical_items=quote.has_physical_items,
        has_digital_items=quote.has_digital_items,
        subtotal_paise=quote.subtotal_paise,
        shipping_paise=quote.shipping_paise,
        gst_paise=quote.gst_paise,
        total_paise=quote.total_paise,
        shipping_name=addr.name.strip() if addr else None,
        shipping_phone=addr.phone.strip() if addr else None,
        shipping_line1=addr.line1.strip() if addr else None,
        shipping_line2=addr.line2.strip() if addr else None,
        shipping_city=addr.city.strip() if addr else None,
        shipping_state=addr.state.strip() if addr else None,
        shipping_postal_code=addr.postal_code.strip() if addr else None,
        shipping_country=addr.country.strip() if addr else None,
        items=order_items_to_create,
    )
    db.add(order)
    db.flush()

    if payload.payment_provider == "sandbox":
        result = initiate_sandbox_payment(order, payload.simulate_outcome)
        order.payment_reference = result.payment_reference
        if result.payment_status == "failed":
            order.payment_status = "failed"
            order.status = "cancelled"
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Sandbox payment declined. Your cart was preserved so you can try again.",
            )
        fulfill_paid_order(db, order, result.payment_reference)
        db.commit()
        db.refresh(order)
        loaded = db.scalar(select(Order).options(selectinload(Order.items)).where(Order.id == order.id))
        return CheckoutResponse(
            order=OrderOut.model_validate(loaded),
            message="Payment successful! Soft copies are unlocked in My Library.",
        )

    # Stripe Test Mode
    result = initiate_stripe_checkout(order)
    order.payment_reference = result.payment_reference
    db.commit()
    loaded = db.scalar(select(Order).options(selectinload(Order.items)).where(Order.id == order.id))
    return CheckoutResponse(
        order=OrderOut.model_validate(loaded),
        redirect_url=result.redirect_url,
        message="Redirecting to Stripe Checkout...",
    )


@router.post("/payments/stripe/verify", response_model=OrderOut)
def verify_stripe_payment(
    payload: StripeVerifyRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> OrderOut:
    is_paid, order_id = retrieve_stripe_session(payload.session_id)
    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items))
        .where(
            Order.payment_reference == payload.session_id,
            Order.user_id == current_user.id,
        )
    )
    if order is None and order_id is not None:
        order = db.scalar(
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.id == order_id, Order.user_id == current_user.id)
        )
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Matching order not found.")

    if not is_paid:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail="Stripe payment has not been completed yet.")

    fulfill_paid_order(db, order, payload.session_id)
    db.commit()
    db.refresh(order)
    return OrderOut.model_validate(order)


@router.post("/payments/stripe/webhook")
async def stripe_webhook(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    stripe_signature: str | None = Header(default=None, alias="stripe-signature"),
) -> dict[str, bool]:
    settings = get_settings()
    if not settings.stripe_enabled or not settings.stripe_webhook_secret:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Stripe webhook not configured.")

    import stripe

    stripe.api_key = settings.stripe_secret_key
    raw_body = await request.body()
    try:
        event = stripe.Webhook.construct_event(raw_body, stripe_signature, settings.stripe_webhook_secret)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Stripe webhook signature.") from exc

    if event["type"] == "checkout.session.completed":
        session_obj = event["data"]["object"]
        order_id_raw = (session_obj.get("metadata") or {}).get("order_id")
        if order_id_raw:
            order = db.scalar(
                select(Order).options(selectinload(Order.items)).where(Order.id == int(order_id_raw))
            )
            if order is not None:
                fulfill_paid_order(db, order, session_obj.get("id"))
                db.commit()

    return {"received": True}
