import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { BookFormat, BookListItem } from '../types';
import { formatINR, resolveAssetUrl } from '../utils/format';

export function WishlistPage() {
  const { user, loading: authLoading } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const [books, setBooks] = useState<BookListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api.shelf
      .wishlist()
      .then(setBooks)
      .catch(() => showToast('Could not load saved books.', 'error'))
      .finally(() => setLoading(false));
  }, [user, authLoading, showToast]);

  const handleRemove = async (bookId: number) => {
    try {
      await api.shelf.toggleWishlist(bookId);
      setBooks((prev) => prev.filter((b) => b.id !== bookId));
      showToast('Removed from saved books.', 'info');
    } catch {
      showToast('Could not remove book.', 'error');
    }
  };

  const handleAdd = async (book: BookListItem, format: BookFormat) => {
    try {
      await addToCart(book, format, 1);
      showToast(`Added ${format === 'digital' ? 'Soft Copy' : 'Print Edition'} to cart.`, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not add to cart.', 'error');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Heart className="mx-auto h-12 w-12" style={{ color: 'var(--accent-primary)' }} />
        <h1 className="font-editorial mt-4 text-3xl font-semibold">Saved Books</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Sign in to view and manage your saved reading wishlist.
        </p>
        <Link
          to="/auth"
          className="mt-6 inline-block rounded-xl px-5 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-editorial text-3xl font-semibold">Saved Books</h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
        Keep titles close for your next reading mood.
      </p>

      {books.length === 0 ? (
        <div
          className="mt-8 rounded-2xl border p-10 text-center"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <p className="font-editorial text-xl font-semibold">No saved books yet</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Tap the heart icon on any book in the catalog to save it here.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {books.map((book) => (
            <div
              key={book.id}
              className="flex gap-4 rounded-2xl border p-4"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <Link to={`/books/${book.slug}`} className="shrink-0">
                <img
                  src={resolveAssetUrl(book.cover_image)}
                  alt={`${book.title} cover`}
                  className="h-36 w-24 rounded-xl object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link to={`/books/${book.slug}`} className="hover:underline">
                      <h2 className="font-editorial text-lg font-semibold">{book.title}</h2>
                    </Link>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      by {book.author}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(book.id)}
                    aria-label="Remove from saved"
                    className="rounded-lg p-1.5 opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  {!book.in_library && (
                    <button
                      type="button"
                      onClick={() => handleAdd(book, 'digital')}
                      className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Soft Copy {formatINR(book.digital_price_paise)}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={book.stock_quantity <= 0}
                    onClick={() => handleAdd(book, 'physical')}
                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {book.stock_quantity > 0
                      ? `Print ${formatINR(book.physical_price_paise)}`
                      : 'Print Out of Stock'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
