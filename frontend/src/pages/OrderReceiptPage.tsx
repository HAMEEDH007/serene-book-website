import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '../api/client';
import type { Order } from '../types';
import { formatDate, formatINR, formatOrderStatus } from '../utils/format';

export function OrderReceiptPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderNumber) return;
    api.orders
      .detail(orderNumber)
      .then(setOrder)
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-editorial text-2xl font-semibold">Receipt Not Found</h1>
        <Link to="/orders" className="mt-4 inline-block underline">Back to Orders</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="no-print mb-5 flex items-center justify-between">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Printer className="h-4 w-4" />
          Print / Save PDF
        </button>
      </div>

      <div
        className="rounded-3xl border p-6 sm:p-10"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <p className="font-editorial text-2xl font-semibold">Serene Book Press</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Tax Invoice &amp; Order Receipt
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="text-sm font-bold">{order.order_number}</p>
            <p style={{ color: 'var(--text-muted)' }}>Date: {formatDate(order.created_at)}</p>
            <p className="mt-1 font-semibold">Status: {formatOrderStatus(order.status)}</p>
          </div>
        </div>

        {order.has_physical_items && order.shipping_line1 && (
          <div className="mt-5 border-b pb-5 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Ship To
            </p>
            <p className="mt-1 text-sm font-semibold">{order.shipping_name}</p>
            <p>
              {order.shipping_line1}
              {order.shipping_line2 ? `, ${order.shipping_line2}` : ''}
            </p>
            <p>
              {order.shipping_city}, {order.shipping_state} — {order.shipping_postal_code}
            </p>
            <p>{order.shipping_country} &bull; Tel: {order.shipping_phone}</p>
          </div>
        )}

        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              <th className="py-2">Item</th>
              <th className="py-2">Format</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-3">
                  <p className="font-medium">{item.book_title_snapshot}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {item.book_author_snapshot}
                  </p>
                </td>
                <td className="py-3 text-xs capitalize">{item.format === 'digital' ? 'Soft Copy' : 'Physical Print'}</td>
                <td className="py-3 text-right">{item.quantity}</td>
                <td className="py-3 text-right font-medium">{formatINR(item.line_total_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-6 ml-auto max-w-xs space-y-2 border-t pt-4 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-muted)' }}>Subtotal</dt>
            <dd>{formatINR(order.subtotal_paise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-muted)' }}>Shipping</dt>
            <dd>{order.shipping_paise === 0 ? 'Free' : formatINR(order.shipping_paise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-muted)' }}>GST (5% Digital)</dt>
            <dd>{formatINR(order.gst_paise)}</dd>
          </div>
          <div className="flex justify-between border-t pt-2 text-base font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
            <dt>Total Paid</dt>
            <dd>{formatINR(order.total_paise)}</dd>
          </div>
        </dl>

        <p className="mt-6 text-xs" style={{ color: 'var(--text-muted)' }}>
          Payment Provider: {order.payment_provider.toUpperCase()} &bull; Reference: {order.payment_reference}
        </p>
      </div>
    </div>
  );
}
