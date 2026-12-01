from dataclasses import dataclass
import uuid

from fastapi import HTTPException, status

from app.config import get_settings
from app.models import Order


@dataclass(frozen=True)
class PaymentInitResult:
    payment_status: str  # "paid" | "pending" | "failed"
    payment_reference: str
    redirect_url: str | None = None


def initiate_sandbox_payment(order: Order, simulate_outcome: str) -> PaymentInitResult:
    """Process an instant local sandbox payment with optional decline simulation."""
    ref = f"SBX-{uuid.uuid4().hex[:12].upper()}"
    if simulate_outcome == "decline":
        return PaymentInitResult(payment_status="failed", payment_reference=ref)
    return PaymentInitResult(payment_status="paid", payment_reference=ref)


def initiate_stripe_checkout(order: Order) -> PaymentInitResult:
    """Create a Stripe Checkout Session in INR when STRIPE_SECRET_KEY is configured."""
    settings = get_settings()
    if not settings.stripe_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stripe test keys are not configured on the server. Use Sandbox Checkout or add STRIPE_SECRET_KEY to backend/.env.",
        )

    import stripe  # lazy import so sandbox mode never requires stripe runtime init

    stripe.api_key = settings.stripe_secret_key
    line_items = [
        {
            "price_data": {
                "currency": "inr",
                "product_data": {
                    "name": f"{item.book_title_snapshot} ({item.format.title()})",
                    "description": f"by {item.book_author_snapshot}",
                },
                "unit_amount": item.unit_price_paise,
            },
            "quantity": item.quantity,
        }
        for item in order.items
    ]
    if order.shipping_paise > 0:
        line_items.append(
            {
                "price_data": {
                    "currency": "inr",
                    "product_data": {"name": "Standard Physical Delivery"},
                    "unit_amount": order.shipping_paise,
                },
                "quantity": 1,
            }
        )
    if order.gst_paise > 0:
        line_items.append(
            {
                "price_data": {
                    "currency": "inr",
                    "product_data": {"name": "GST (5% on Digital E-Books)"},
                    "unit_amount": order.gst_paise,
                },
                "quantity": 1,
            }
        )

    session = stripe.checkout.Session.create(
        mode="payment",
        line_items=line_items,
        metadata={"order_id": str(order.id), "order_number": order.order_number},
        success_url=f"{settings.frontend_base_url}/checkout/success?session_id={{CHECKOUT_SESSION_ID}}&order={order.order_number}",
        cancel_url=f"{settings.frontend_base_url}/checkout?cancelled=1&order={order.order_number}",
    )
    return PaymentInitResult(
        payment_status="pending",
        payment_reference=session.id,
        redirect_url=session.url,
    )


def retrieve_stripe_session(session_id: str) -> tuple[bool, int | None]:
    """Verify a Stripe Checkout Session directly with Stripe API."""
    settings = get_settings()
    if not settings.stripe_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stripe is not configured on the server.",
        )
    import stripe

    stripe.api_key = settings.stripe_secret_key
    session = stripe.checkout.Session.retrieve(session_id)
    is_paid = session.payment_status == "paid"
    order_id_raw = (session.metadata or {}).get("order_id")
    return is_paid, int(order_id_raw) if order_id_raw else None
