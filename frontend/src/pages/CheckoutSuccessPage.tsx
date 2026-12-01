import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, FileText } from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import type { Order } from '../types';
import { formatINR } from '../utils/format';

export function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const orderParam = searchParams.get('order');
  const { refreshCart } = useCart();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      try {
        if (sessionId) {
          const verified = await api.orders.verifyStripe(sessionId);
          setOrder(verified);
          await refreshCart();
        } else if (orderParam) {
          const fetched = await api.orders.detail(orderParam);
          setOrder(fetched);
        } else {
          setError('No order reference found.');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not verify order.');
      } finally {
        setLoading(false);
      }
    };
    void run();
  }, [sessionId, orderParam, refreshCart]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="font-editorial text-xl">Confirming your payment...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-editorial text-2xl font-semibold">Verification Issue</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          {error ?? 'Order not found.'}
        </p>
        <Link
          to="/orders"
          className="mt-5 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          View My Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div
        className="rounded-3xl border p-8 text-center"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <CheckCircle2 className="mx-auto h-14 w-14" style={{ color: 'var(--accent-primary)' }} />
        <h1 className="font-editorial mt-4 text-3xl font-semibold">Thank You for Your Order</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Order <strong>{order.order_number}</strong> is confirmed ({formatINR(order.total_paise)}).
        </p>

        {order.has_digital_items && (
          <div
            className="mt-5 rounded-2xl border p-4 text-sm"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--accent-soft)' }}
          >
            Your purchased soft copies are unlocked immediately in <strong>My Library</strong>.
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {order.has_digital_items && (
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <BookOpen className="h-4 w-4" />
              Open My Library
            </Link>
          )}
          <Link
            to={`/orders/${order.order_number}`}
            className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileText className="h-4 w-4" />
            View Printable Receipt
          </Link>
        </div>
      </div>
    </div>
  );
}
