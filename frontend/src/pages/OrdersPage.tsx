import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Package } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Order } from '../types';
import { formatDate, formatINR, formatOrderStatus } from '../utils/format';

export function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    api.orders
      .list()
      .then(setOrders)
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="h-60 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Package className="mx-auto h-10 w-10" style={{ color: 'var(--accent-primary)' }} />
        <h1 className="font-editorial mt-4 text-3xl font-semibold">Order History</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Sign in to track physical shipments and download GST receipts.
        </p>
        <Link
          to="/auth?redirect=/orders"
          className="mt-5 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-editorial text-3xl font-semibold">Your Orders</h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
        Track print deliveries and review soft-copy receipts.
      </p>

      {orders.length === 0 ? (
        <div
          className="mt-8 rounded-2xl border p-10 text-center"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <p className="font-editorial text-xl font-semibold">No orders yet</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            Browse Books
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border p-5"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <span className="font-semibold">{order.order_number}</span>
                  <span className="ml-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {formatDate(order.created_at)}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span
                    className="rounded-full px-3 py-1 font-semibold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                  >
                    {formatOrderStatus(order.status)}
                  </span>
                  <span className="text-sm font-bold">{formatINR(order.total_paise)}</span>
                </div>
              </div>

              <ul className="mt-3 space-y-1.5 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      {item.book_title_snapshot}{' '}
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        ({item.format === 'physical' ? `Print × ${item.quantity}` : 'Soft Copy'})
                      </span>
                    </span>
                    <span className="font-medium">{formatINR(item.line_total_paise)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  Payment: {order.payment_provider.toUpperCase()} ({order.payment_status})
                </span>
                <Link
                  to={`/orders/${order.order_number}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-semibold"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Receipt
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
