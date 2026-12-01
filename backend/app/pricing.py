from dataclasses import dataclass

FLAT_SHIPPING_PAISE = 4900  # ₹49.00
FREE_SHIPPING_THRESHOLD_PAISE = 49900  # ₹499.00
DIGITAL_GST_RATE = 0.05  # 5% GST on digital e-books; printed books are 0% GST in India


@dataclass(frozen=True)
class QuoteItem:
    format: str  # "physical" | "digital"
    quantity: int
    unit_price_paise: int


@dataclass(frozen=True)
class OrderQuote:
    physical_subtotal_paise: int
    digital_subtotal_paise: int
    subtotal_paise: int
    shipping_paise: int
    gst_paise: int
    total_paise: int
    has_physical_items: bool
    has_digital_items: bool
    free_shipping_remaining_paise: int


def calculate_order_totals(items: list[QuoteItem]) -> OrderQuote:
    """Calculate deterministic INR totals in paise for physical and digital items."""
    physical_subtotal = 0
    digital_subtotal = 0
    has_physical = False
    has_digital = False

    for item in items:
        line_total = item.unit_price_paise * item.quantity
        if item.format == "physical":
            has_physical = True
            physical_subtotal += line_total
        elif item.format == "digital":
            has_digital = True
            digital_subtotal += line_total
        else:
            raise ValueError(f"Unsupported item format: {item.format}")

    subtotal = physical_subtotal + digital_subtotal
    if has_physical and physical_subtotal < FREE_SHIPPING_THRESHOLD_PAISE:
        shipping = FLAT_SHIPPING_PAISE
        free_shipping_remaining = FREE_SHIPPING_THRESHOLD_PAISE - physical_subtotal
    else:
        shipping = 0
        free_shipping_remaining = 0

    gst = round(digital_subtotal * DIGITAL_GST_RATE)
    total = subtotal + shipping + gst

    return OrderQuote(
        physical_subtotal_paise=physical_subtotal,
        digital_subtotal_paise=digital_subtotal,
        subtotal_paise=subtotal,
        shipping_paise=shipping,
        gst_paise=gst,
        total_paise=total,
        has_physical_items=has_physical,
        has_digital_items=has_digital,
        free_shipping_remaining_paise=free_shipping_remaining,
    )
