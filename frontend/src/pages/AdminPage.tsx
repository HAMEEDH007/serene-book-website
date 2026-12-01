import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookPlus, Edit3, FileText, Package, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { ModalDialog } from '../components/ModalDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AdminStats, BookListItem, ChapterDetail, Order } from '../types';
import { formatDate, formatINR, formatOrderStatus } from '../utils/format';

interface BookFormState {
  id?: number;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  description: string;
  genre: string;
  isbn: string;
  language: string;
  page_count: number;
  published_year: number;
  cover_palette: string;
  physical_price_rupees: number;
  digital_price_rupees: number;
  stock_quantity: number;
  is_featured: boolean;
  is_published: boolean;
}

const EMPTY_BOOK_FORM: BookFormState = {
  slug: '',
  title: '',
  subtitle: '',
  author: '',
  description: '',
  genre: 'Mindfulness',
  isbn: '',
  language: 'English',
  page_count: 200,
  published_year: 2026,
  cover_palette: 'sage',
  physical_price_rupees: 499,
  digital_price_rupees: 229,
  stock_quantity: 20,
  is_featured: false,
  is_published: true,
};

export function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'books' | 'orders'>('books');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [books, setBooks] = useState<BookListItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookForm, setBookForm] = useState<BookFormState>(EMPTY_BOOK_FORM);
  const [savingBook, setSavingBook] = useState(false);

  const [chaptersBook, setChaptersBook] = useState<BookListItem | null>(null);
  const [chapters, setChapters] = useState<ChapterDetail[]>([]);
  const [chNum, setChNum] = useState(1);
  const [chTitle, setChTitle] = useState('');
  const [chMd, setChMd] = useState('');
  const [chMinutes, setChMinutes] = useState(6);
  const [chPreview, setChPreview] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const [s, b, o] = await Promise.all([
        api.admin.stats(),
        api.admin.books(),
        api.admin.orders(),
      ]);
      setStats(s);
      setBooks(b);
      setOrders(o);
    } catch {
      showToast('Could not load admin dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    if (!authLoading) {
      void loadAll();
    }
  }, [authLoading, loadAll]);

  const openNewBook = () => {
    setBookForm(EMPTY_BOOK_FORM);
    setBookModalOpen(true);
  };

  const openEditBook = (b: BookListItem) => {
    setBookForm({
      id: b.id,
      slug: b.slug,
      title: b.title,
      subtitle: b.subtitle,
      author: b.author,
      description: b.description,
      genre: b.genre,
      isbn: '',
      language: b.language,
      page_count: b.page_count,
      published_year: b.published_year,
      cover_palette: b.cover_palette,
      physical_price_rupees: Math.round(b.physical_price_paise / 100),
      digital_price_rupees: Math.round(b.digital_price_paise / 100),
      stock_quantity: b.stock_quantity,
      is_featured: b.is_featured,
      is_published: b.is_published,
    });
    setBookModalOpen(true);
  };

  const handleSaveBook = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBook(true);
    const payload = {
      slug: bookForm.slug.trim().toLowerCase(),
      title: bookForm.title.trim(),
      subtitle: bookForm.subtitle.trim(),
      author: bookForm.author.trim(),
      description: bookForm.description.trim(),
      genre: bookForm.genre.trim(),
      isbn: bookForm.isbn.trim(),
      language: bookForm.language.trim(),
      page_count: Number(bookForm.page_count),
      published_year: Number(bookForm.published_year),
      cover_palette: bookForm.cover_palette,
      physical_price_paise: Math.round(Number(bookForm.physical_price_rupees) * 100),
      digital_price_paise: Math.round(Number(bookForm.digital_price_rupees) * 100),
      stock_quantity: Number(bookForm.stock_quantity),
      is_featured: bookForm.is_featured,
      is_published: bookForm.is_published,
    };
    try {
      if (bookForm.id) {
        await api.admin.updateBook(bookForm.id, payload);
        showToast('Book updated.', 'success');
      } else {
        await api.admin.createBook(payload);
        showToast('Book created.', 'success');
      }
      setBookModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to save book.', 'error');
    } finally {
      setSavingBook(false);
    }
  };

  const handleDeleteBook = async (id: number, title: string) => {
    if (!window.confirm(`Delete "${title}" permanently?`)) return;
    try {
      await api.admin.deleteBook(id);
      showToast('Book deleted.', 'info');
      await loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Delete failed.', 'error');
    }
  };

  const openChapters = async (book: BookListItem) => {
    setChaptersBook(book);
    try {
      const chs = await api.admin.chapters(book.id);
      setChapters(chs);
      setChNum((chs.at(-1)?.chapter_number ?? 0) + 1);
      setChTitle('');
      setChMd('');
      setChPreview(chs.length === 0);
    } catch {
      showToast('Could not load chapters.', 'error');
    }
  };

  const handleCreateChapter = async (e: FormEvent) => {
    e.preventDefault();
    if (!chaptersBook) return;
    try {
      const created = await api.admin.createChapter(chaptersBook.id, {
        chapter_number: Number(chNum),
        title: chTitle,
        content_markdown: chMd,
        reading_time_minutes: Number(chMinutes),
        is_free_preview: chPreview,
      });
      const updated = [...chapters, created].sort((a, b) => a.chapter_number - b.chapter_number);
      setChapters(updated);
      setChNum(created.chapter_number + 1);
      setChTitle('');
      setChMd('');
      setChPreview(false);
      showToast('Chapter added.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to add chapter.', 'error');
    }
  };

  const handleDeleteChapter = async (chapterId: number) => {
    try {
      await api.admin.deleteChapter(chapterId);
      setChapters((prev) => prev.filter((c) => c.id !== chapterId));
      await loadAll();
    } catch {
      showToast('Could not delete chapter.', 'error');
    }
  };

  const handleOrderStatus = async (orderId: number, status: string) => {
    try {
      const updated = await api.admin.updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(`Order ${updated.order_number} marked ${formatOrderStatus(status)}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not update status.', 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-12 w-12" style={{ color: 'var(--accent-warm)' }} />
        <h1 className="font-editorial mt-4 text-3xl font-semibold">Admin Access Required</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Sign in with an administrator account to manage inventory and physical shipments.
        </p>
        <Link
          to="/auth?redirect=/admin"
          className="mt-6 inline-block rounded-xl px-5 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Sign In as Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">Curator &amp; Fulfillment Admin</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Manage books, chapters, physical stock, and customer delivery statuses.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewBook}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <BookPlus className="h-4 w-4" />
          Add New Book
        </button>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-6">
          {[
            { label: 'Total Books', value: stats.total_books },
            { label: 'Paid Revenue', value: formatINR(stats.paid_revenue_paise) },
            { label: 'Total Orders', value: stats.total_orders },
            { label: 'Pending Shipments', value: stats.pending_physical_orders },
            { label: 'Low Stock (<=5)', value: stats.low_stock_books },
            { label: 'Registered Users', value: stats.total_users },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border p-4"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {kpi.label}
              </p>
              <p className="mt-1 text-xl font-bold">{kpi.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-8 flex gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => setTab('books')}
          className="rounded-xl px-4 py-2 text-sm font-semibold"
          style={{
            backgroundColor: tab === 'books' ? 'var(--accent-primary)' : 'var(--bg-surface)',
            color: tab === 'books' ? '#fff' : 'var(--text-primary)',
          }}
        >
          Catalog &amp; Inventory ({books.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('orders')}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold"
          style={{
            backgroundColor: tab === 'orders' ? 'var(--accent-primary)' : 'var(--bg-surface)',
            color: tab === 'orders' ? '#fff' : 'var(--text-primary)',
          }}
        >
          <Package className="h-4 w-4" />
          Orders Fulfillment ({orders.length})
        </button>
      </div>

      {loading ? (
        <div className="mt-6 h-64 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      ) : tab === 'books' ? (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="admin-books-caption"
          className="table-wrapper mt-6"
        >
          <table className="serene-table">
            <caption id="admin-books-caption" className="visually-hidden">
              Book catalog and stock management
            </caption>
            <thead>
              <tr>
                <th>Title</th>
                <th>Genre</th>
                <th>Soft Copy</th>
                <th>Print</th>
                <th>Stock</th>
                <th>Chapters</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <th>
                    <div className="font-semibold">{b.title}</div>
                    <div className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                      {b.author}
                    </div>
                  </th>
                  <td data-label="Genre">{b.genre}</td>
                  <td data-label="Soft Copy">{formatINR(b.digital_price_paise)}</td>
                  <td data-label="Print">{formatINR(b.physical_price_paise)}</td>
                  <td data-label="Stock">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: b.stock_quantity <= 5 ? 'light-dark(#fdecea, #3c1e1b)' : 'var(--accent-soft)',
                        color: b.stock_quantity <= 5 ? '#c93b2b' : 'var(--accent-primary)',
                      }}
                    >
                      {b.stock_quantity} left
                    </span>
                  </td>
                  <td data-label="Chapters">{b.chapter_count}</td>
                  <td data-label="Actions">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditBook(b)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void openChapters(b)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <FileText className="h-3 w-3" /> Chapters
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBook(b.id, b.title)}
                        aria-label={`Delete ${b.title}`}
                        className="rounded-lg border px-2 py-1 text-xs text-red-500"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="admin-orders-caption"
          className="table-wrapper mt-6"
        >
          <table className="serene-table">
            <caption id="admin-orders-caption" className="visually-hidden">
              Customer orders and physical shipping fulfillment
            </caption>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Date</th>
                <th>Type</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Shipping City</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <th>
                    <Link to={`/orders/${o.order_number}`} className="underline">
                      {o.order_number}
                    </Link>
                  </th>
                  <td data-label="Date">{formatDate(o.created_at)}</td>
                  <td data-label="Type">
                    {o.has_physical_items && o.has_digital_items
                      ? 'Print + Digital'
                      : o.has_physical_items
                        ? 'Physical Print'
                        : 'Digital Only'}
                  </td>
                  <td data-label="Total" className="font-semibold">
                    {formatINR(o.total_paise)}
                  </td>
                  <td data-label="Payment">
                    {o.payment_provider} ({o.payment_status})
                  </td>
                  <td data-label="Shipping City">
                    {o.shipping_city ? `${o.shipping_city}, ${o.shipping_state}` : '—'}
                  </td>
                  <td data-label="Status">
                    <select
                      aria-label={`Order status for ${o.order_number}`}
                      value={o.status}
                      onChange={(e) => void handleOrderStatus(o.id, e.target.value)}
                      className="serene-input py-1 text-xs"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="processing">Processing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Book Modal */}
      <ModalDialog
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={bookForm.id ? 'Edit Book Details' : 'Add New Book'}
      >
        <form onSubmit={handleSaveBook} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-title" className="mb-1 block text-xs font-semibold">Title</label>
              <input
                id="bk-title"
                required
                value={bookForm.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setBookForm((f) => ({
                    ...f,
                    title,
                    slug: f.id
                      ? f.slug
                      : title
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-|-$/g, ''),
                  }));
                }}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-slug" className="mb-1 block text-xs font-semibold">URL Slug</label>
              <input
                id="bk-slug"
                required
                pattern="^[a-z0-9-]+$"
                value={bookForm.slug}
                onChange={(e) => setBookForm({ ...bookForm, slug: e.target.value })}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-author" className="mb-1 block text-xs font-semibold">Author</label>
              <input
                id="bk-author"
                required
                value={bookForm.author}
                onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-genre" className="mb-1 block text-xs font-semibold">Genre</label>
              <input
                id="bk-genre"
                required
                value={bookForm.genre}
                onChange={(e) => setBookForm({ ...bookForm, genre: e.target.value })}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-digital" className="mb-1 block text-xs font-semibold">Soft Copy Price (₹)</label>
              <input
                id="bk-digital"
                type="number"
                min={0}
                required
                value={bookForm.digital_price_rupees}
                onChange={(e) => setBookForm({ ...bookForm, digital_price_rupees: Number(e.target.value) })}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-physical" className="mb-1 block text-xs font-semibold">Print Price (₹)</label>
              <input
                id="bk-physical"
                type="number"
                min={0}
                required
                value={bookForm.physical_price_rupees}
                onChange={(e) => setBookForm({ ...bookForm, physical_price_rupees: Number(e.target.value) })}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-stock" className="mb-1 block text-xs font-semibold">Print Stock Qty</label>
              <input
                id="bk-stock"
                type="number"
                min={0}
                required
                value={bookForm.stock_quantity}
                onChange={(e) => setBookForm({ ...bookForm, stock_quantity: Number(e.target.value) })}
                className="serene-input"
              />
            </div>
            <div>
              <label htmlFor="bk-palette" className="mb-1 block text-xs font-semibold">Cover Palette</label>
              <select
                id="bk-palette"
                value={bookForm.cover_palette}
                onChange={(e) => setBookForm({ ...bookForm, cover_palette: e.target.value })}
                className="serene-input"
              >
                <option value="sage">Sage</option>
                <option value="indigo">Indigo</option>
                <option value="terracotta">Terracotta</option>
                <option value="moss">Moss</option>
                <option value="ochre">Ochre</option>
                <option value="plum">Plum</option>
                <option value="slate">Slate</option>
                <option value="umber">Umber</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="bk-desc" className="mb-1 block text-xs font-semibold">Synopsis</label>
            <textarea
              id="bk-desc"
              rows={3}
              required
              minLength={10}
              value={bookForm.description}
              onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
              className="serene-input"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={bookForm.is_featured}
                onChange={(e) => setBookForm({ ...bookForm, is_featured: e.target.checked })}
              />
              Featured on Storefront
            </label>
            <label className="inline-flex items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={bookForm.is_published}
                onChange={(e) => setBookForm({ ...bookForm, is_published: e.target.checked })}
              />
              Published
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBookModalOpen(false)}
              className="rounded-xl border px-4 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBook}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {savingBook ? 'Saving...' : 'Save Book'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Chapters Manager Modal */}
      <ModalDialog
        open={Boolean(chaptersBook)}
        onClose={() => setChaptersBook(null)}
        title={chaptersBook ? `Chapters: ${chaptersBook.title}` : 'Chapters'}
      >
        <div className="space-y-4">
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {chapters.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <span className="font-semibold">
                    Ch. {ch.chapter_number}: {ch.title}
                  </span>
                  {ch.is_free_preview && (
                    <span className="ml-2 rounded-full px-2 py-0.5 text-[10px]" style={{ backgroundColor: 'var(--accent-soft)' }}>
                      Free Preview
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteChapter(ch.id)}
                  className="text-red-500 hover:opacity-80"
                  aria-label={`Delete chapter ${ch.chapter_number}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateChapter} className="space-y-3 border-t pt-4 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-sm font-semibold">Add Chapter</h2>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="ch-num" className="mb-1 block font-semibold">No.</label>
                <input
                  id="ch-num"
                  type="number"
                  min={1}
                  required
                  value={chNum}
                  onChange={(e) => setChNum(Number(e.target.value))}
                  className="serene-input"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="ch-title" className="mb-1 block font-semibold">Chapter Title</label>
                <input
                  id="ch-title"
                  required
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  className="serene-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ch-md" className="mb-1 block font-semibold">Markdown Content</label>
              <textarea
                id="ch-md"
                rows={4}
                required
                minLength={10}
                value={chMd}
                onChange={(e) => setChMd(e.target.value)}
                placeholder="## Section Heading&#10;&#10;Chapter prose..."
                className="serene-input"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={chPreview}
                    onChange={(e) => setChPreview(e.target.checked)}
                  />
                  Free Preview
                </label>
                <label className="inline-flex items-center gap-1.5 font-medium">
                  Mins:
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={chMinutes}
                    onChange={(e) => setChMinutes(Number(e.target.value))}
                    className="serene-input w-16 py-1"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl px-4 py-2 font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Chapter
              </button>
            </div>
          </form>
        </div>
      </ModalDialog>
    </div>
  );
}
