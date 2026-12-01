import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Package, ShoppingBag, Tablet, Trash2, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatINR, resolveAssetUrl } from '../utils/format';

export function CartPage() {
  const { user } = useAuth();
  const { items, quote, updateQuantity, removeItem } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleQty = async (id: number, nextQty: number) => {
    try {
      await updateQuantity(id, nextQty);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update quantity.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-editorial text-3xl font-semibold">Your Shopping Bag</h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
        Combine physical print editions and soft copies in one unified checkout.
      </p>

      {items.length === 0 ? (
        <div
          className="mt-8 rounded-2xl border p-10 text-center"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <ShoppingBag className="mx-auto h-10 w-10" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="font-editorial mt-3 text-xl font-semibold">Your bag is empty</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Explore our collection of print editions and quiet digital reads.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            Explore Books
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Items */}
          <div className="space-y-4 lg:col-span-8">
            {quote.has_physical_items && quote.free_shipping_remaining_paise > 0 && (
              <div
                className="flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
              >
                <Truck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <span>
                  Add <strong>{formatINR(quote.free_shipping_remaining_paise)}</strong> more in physical
                  books to unlock <strong>free shipping</strong> (currently ₹49).
                </span>
              </div>
            )}

            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-4 rounded-2xl border p-4"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <Link to={`/books/${item.slug}`} className="shrink-0">
                  <img
                    src={resolveAssetUrl(item.cover_image)}
                    alt={`${item.title} cover`}
                    className="h-24 w-16 rounded-lg object-cover"
                  />
                </Link>

                <div className="min-w-[180px] flex-1">
                  <Link to={`/books/${item.slug}`} className="font-editorial text-lg font-semibold hover:underline">
                    {item.title}
                  </Link>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    by {item.author}
                  </p>
                  <span
                    className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {item.format === 'physical' ? (
                      <>
                        <Package className="h-3 w-3" /> Print Edition
                      </>
                    ) : (
                      <>
                        <Tablet className="h-3 w-3" /> Soft Copy (Web Reader)
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {item.format === 'physical' ? (
                    <div
                      className="inline-flex items-center rounded-xl border"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1}
                        onClick={() => handleQty(item.id, item.quantity - 1)}
                        className="px-2.5 py-1 text-sm font-semibold disabled:opacity-40"
                      >
                        -
                      </button>
                      <span className="px-2.5 text-sm font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= item.stock_quantity}
                        onClick={() => handleQty(item.id, item.quantity + 1)}
                        className="px-2.5 py-1 text-sm font-semibold disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Qty 1
                    </span>
                  )}

                  <div className="w-20 text-right text-sm font-bold">
                    {formatINR(item.line_total_paise)}
                  </div>

                  <button
                    type="button"
                    onClick={() => void removeItem(item.id)}
                    aria-label="Remove item"
                    className="rounded-lg p-1.5 opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <aside className="lg:col-span-4">
            <div
              className="sticky top-24 rounded-2xl border p-6"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <h2 className="font-editorial text-xl font-semibold">Order Summary</h2>
              <dl className="mt-4 space-y-2.5 text-sm">
                {quote.physical_subtotal_paise > 0 && (
                  <div className="flex justify-between">
                    <dt style={{ color: 'var(--text-muted)' }}>Physical Books</dt>
                    <dd className="font-medium">{formatINR(quote.physical_subtotal_paise)}</dd>
                  </div>
                )}
                {quote.digital_subtotal_paise > 0 && (
                  <div className="flex justify-between">
                    <dt style={{ color: 'var(--text-muted)' }}>Soft Copies</dt>
                    <dd className="font-medium">{formatINR(quote.digital_subtotal_paise)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>Shipping</dt>
                  <dd className="font-medium">
                    {quote.has_physical_items
                      ? quote.shipping_paise === 0
                        ? 'Free'
                        : formatINR(quote.shipping_paise)
                      : '₹0 (Digital)'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>GST (5% on e-books)</dt>
                  <dd className="font-medium">{formatINR(quote.gst_paise)}</dd>
                </div>
                <div
                  className="flex justify-between border-t pt-3 text-base font-bold"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <dt>Total</dt>
                  <dd>{formatINR(quote.total_paise)}</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => navigate(user ? '/checkout' : '/auth?redirect=/checkout')}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <span>{user ? 'Proceed to Checkout' : 'Sign in to Checkout'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
