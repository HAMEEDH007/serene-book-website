import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, Lock, ShieldCheck, Truck } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { ShippingAddress } from '../types';
import { formatINR } from '../utils/format';

export function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { items, quote, stripeEnabled, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [paymentProvider, setPaymentProvider] = useState<'sandbox' | 'stripe'>('sandbox');
  const [simulateOutcome, setSimulateOutcome] = useState<'success' | 'decline'>('success');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [address, setAddress] = useState<ShippingAddress>({
    name: user?.name ?? '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Lock className="mx-auto h-10 w-10" style={{ color: 'var(--accent-primary)' }} />
        <h1 className="font-editorial mt-4 text-3xl font-semibold">Sign in to Complete Checkout</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Your shopping bag will be preserved automatically when you sign in.
        </p>
        <Link
          to="/auth?redirect=/checkout"
          className="mt-6 inline-block rounded-xl px-5 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Sign in or Create Account
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-editorial text-3xl font-semibold">Nothing to Checkout</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Add a print edition or soft copy to your bag first.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl px-5 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await api.orders.checkout({
        payment_provider: paymentProvider,
        simulate_outcome: simulateOutcome,
        shipping_address: quote.has_physical_items ? address : null,
      });

      if (res.redirect_url) {
        window.location.href = res.redirect_url;
        return;
      }

      await refreshCart();
      showToast('Order placed & confirmed!', 'success');
      navigate(`/checkout/success?order=${encodeURIComponent(res.order.order_number)}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Checkout failed.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-editorial text-3xl font-semibold">Checkout</h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
        {quote.has_physical_items
          ? 'Enter your delivery address and choose your payment gateway.'
          : 'Digital-only order — instant unlock in My Library after payment.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {quote.has_physical_items && (
            <section
              className="rounded-2xl border p-6"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <h2 className="font-editorial flex items-center gap-2 text-xl font-semibold">
                <Truck className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
                Physical Delivery Address
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ship-name" className="mb-1 block text-xs font-semibold">
                    Recipient Full Name
                  </label>
                  <input
                    id="ship-name"
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    value={address.name}
                    onChange={(e) => setAddress({ ...address, name: e.target.value })}
                    className="serene-input"
                  />
                  <div className="field-error-msg">Enter the recipient&apos;s full name.</div>
                </div>

                <div>
                  <label htmlFor="ship-phone" className="mb-1 block text-xs font-semibold">
                    Phone Number
                  </label>
                  <input
                    id="ship-phone"
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    minLength={7}
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="serene-input"
                  />
                  <div className="field-error-msg">Enter a valid contact phone number.</div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ship-line1" className="mb-1 block text-xs font-semibold">
                    Street Address / Flat &amp; Building
                  </label>
                  <input
                    id="ship-line1"
                    type="text"
                    name="address-line1"
                    autoComplete="address-line1"
                    required
                    minLength={3}
                    value={address.line1}
                    onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                    placeholder="14 Banyan Lane, Apt 3B"
                    className="serene-input"
                  />
                  <div className="field-error-msg">Enter your street or building address.</div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ship-line2" className="mb-1 block text-xs font-semibold">
                    Landmark / Locality (Optional)
                  </label>
                  <input
                    id="ship-line2"
                    type="text"
                    name="address-line2"
                    autoComplete="address-line2"
                    value={address.line2}
                    onChange={(e) => setAddress({ ...address, line2: e.target.value })}
                    placeholder="Indiranagar"
                    className="serene-input"
                  />
                </div>

                <div>
                  <label htmlFor="ship-city" className="mb-1 block text-xs font-semibold">
                    City
                  </label>
                  <input
                    id="ship-city"
                    type="text"
                    name="city"
                    autoComplete="address-level2"
                    required
                    minLength={2}
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    placeholder="Bengaluru"
                    className="serene-input"
                  />
                  <div className="field-error-msg">Enter a city name.</div>
                </div>

                <div>
                  <label htmlFor="ship-state" className="mb-1 block text-xs font-semibold">
                    State
                  </label>
                  <input
                    id="ship-state"
                    type="text"
                    name="state"
                    autoComplete="address-level1"
                    required
                    minLength={2}
                    value={address.state}
                    onChange={(e) => setAddress({ ...address, state: e.target.value })}
                    placeholder="Karnataka"
                    className="serene-input"
                  />
                  <div className="field-error-msg">Enter a state or province.</div>
                </div>

                <div>
                  <label htmlFor="ship-postal" className="mb-1 block text-xs font-semibold">
                    PIN / Postal Code
                  </label>
                  <input
                    id="ship-postal"
                    type="text"
                    name="postal-code"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    required
                    minLength={4}
                    value={address.postal_code}
                    onChange={(e) => setAddress({ ...address, postal_code: e.target.value })}
                    placeholder="560038"
                    className="serene-input"
                  />
                  <div className="field-error-msg">Enter a valid PIN / postal code.</div>
                </div>

                <div>
                  <label htmlFor="ship-country" className="mb-1 block text-xs font-semibold">
                    Country
                  </label>
                  <input
                    id="ship-country"
                    type="text"
                    name="country"
                    autoComplete="country-name"
                    required
                    value={address.country}
                    onChange={(e) => setAddress({ ...address, country: e.target.value })}
                    className="serene-input"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Payment Gateway Selection */}
          <section
            className="rounded-2xl border p-6"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <h2 className="font-editorial flex items-center gap-2 text-xl font-semibold">
              <CreditCard className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
              Payment Gateway
            </h2>

            <div className="mt-4 space-y-3">
              <label
                className="flex cursor-pointer items-start gap-3 rounded-xl border p-4"
                style={{
                  borderColor:
                    paymentProvider === 'sandbox' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor:
                    paymentProvider === 'sandbox' ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <input
                  type="radio"
                  name="paymentProvider"
                  checked={paymentProvider === 'sandbox'}
                  onChange={() => setPaymentProvider('sandbox')}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Serene Sandbox Payment Gateway</span>
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ backgroundColor: 'var(--accent-primary)' }}>
                      Ready Locally
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Instant local payment processor for testing UPI/Card approvals or declines without external API keys.
                  </p>

                  {paymentProvider === 'sandbox' && (
                    <div className="mt-3 flex flex-wrap gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-medium">
                        <input
                          type="radio"
                          name="simOutcome"
                          checked={simulateOutcome === 'success'}
                          onChange={() => setSimulateOutcome('success')}
                        />
                        Simulate Approved Payment
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-medium">
                        <input
                          type="radio"
                          name="simOutcome"
                          checked={simulateOutcome === 'decline'}
                          onChange={() => setSimulateOutcome('decline')}
                        />
                        Simulate Declined Card
                      </label>
                    </div>
                  )}
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  stripeEnabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-65'
                }`}
                style={{
                  borderColor:
                    paymentProvider === 'stripe' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                }}
              >
                <input
                  type="radio"
                  name="paymentProvider"
                  disabled={!stripeEnabled}
                  checked={paymentProvider === 'stripe'}
                  onChange={() => setPaymentProvider('stripe')}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Stripe Test Checkout</span>
                    <span className="rounded-full border px-2 py-0.5 text-[11px] font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                      {stripeEnabled ? 'Configured' : 'Requires STRIPE_SECRET_KEY'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {stripeEnabled
                      ? 'Redirects to hosted Stripe Test Checkout in INR and verifies via webhook/session.'
                      : 'Add STRIPE_SECRET_KEY in backend/.env to activate hosted Stripe Test Checkout.'}
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div
            className="sticky top-24 rounded-2xl border p-6"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <h2 className="font-editorial text-xl font-semibold">Order Review</h2>
            <ul className="mt-4 divide-y text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.format === 'physical' ? `Print × ${item.quantity}` : 'Soft Copy (Web Reader)'}
                    </p>
                  </div>
                  <span className="font-semibold">{formatINR(item.line_total_paise)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t pt-4 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-muted)' }}>Subtotal</dt>
                <dd>{formatINR(quote.subtotal_paise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-muted)' }}>Shipping</dt>
                <dd>{quote.shipping_paise === 0 ? 'Free' : formatINR(quote.shipping_paise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-muted)' }}>GST (5% on e-books)</dt>
                <dd>{formatINR(quote.gst_paise)}</dd>
              </div>
              <div
                className="flex justify-between border-t pt-3 text-base font-bold"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <dt>Payable Total</dt>
                <dd>{formatINR(quote.total_paise)}</dd>
              </div>
            </dl>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                style={{
                  borderColor: '#c93b2b',
                  backgroundColor: 'light-dark(#fdecea, #3c1e1b)',
                }}
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Processing Payment...'
                  : `Pay ${formatINR(quote.total_paise)} & Place Order`}
              </span>
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
