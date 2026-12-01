import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Heart,
  Lock,
  Package,
  ShoppingBag,
  Star,
  Tablet,
  Unlock,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { BookDetail, BookFormat } from '../types';
import { formatDate, formatINR, resolveAssetUrl } from '../utils/format';

export function BookDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [book, setBook] = useState<BookDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFormat, setSelectedFormat] = useState<BookFormat>('digital');
  const [physicalQty, setPhysicalQty] = useState(1);
  const [adding, setAdding] = useState(false);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBook = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const data = await api.books.detail(slug);
      setBook(data);
      if (data.in_library && data.stock_quantity > 0) {
        setSelectedFormat('physical');
      }
    } catch {
      setBook(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadBook();
  }, [loadBook, user]);

  const handleAddToCart = async () => {
    if (!book) return;
    setAdding(true);
    try {
      await addToCart(book, selectedFormat, selectedFormat === 'physical' ? physicalQty : 1);
      showToast(
        `Added "${book.title}" (${selectedFormat === 'digital' ? 'Soft Copy' : 'Print Edition'}) to cart.`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof ApiError || err instanceof Error ? err.message : 'Could not add to cart.';
      showToast(msg, 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!book) return;
    if (!user) {
      showToast('Sign in to save books to your wishlist.', 'info');
      navigate('/auth');
      return;
    }
    try {
      const res = await api.shelf.toggleWishlist(book.id);
      setBook((prev) => (prev ? { ...prev, in_wishlist: res.in_wishlist } : prev));
      showToast(res.in_wishlist ? 'Saved to wishlist.' : 'Removed from wishlist.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not update wishlist.', 'error');
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!book) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.books.submitReview(book.slug, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewTitle('');
      setReviewComment('');
      await loadBook();
      showToast('Thank you! Your review has been published.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-3xl border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }} />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-editorial text-3xl font-semibold">Book Not Found</h1>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalog
        </Link>
      </div>
    );
  }

  const outOfStock = selectedFormat === 'physical' && book.stock_quantity <= 0;
  const alreadyOwnedDigital = selectedFormat === 'digital' && book.in_library;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        style={{ color: 'var(--text-muted)' }}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Catalog
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Cover */}
        <div className="lg:col-span-4">
          <div
            className="overflow-hidden rounded-2xl border shadow-md"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <img
              src={resolveAssetUrl(book.cover_image)}
              alt={`${book.title} cover`}
              className="aspect-[7/10] w-full object-cover"
            />
          </div>

          <div
            className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border p-4 text-xs"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Language</span>
              <p className="font-semibold">{book.language}</p>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Pages</span>
              <p className="font-semibold">{book.page_count} pp.</p>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Published</span>
              <p className="font-semibold">{book.published_year}</p>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>ISBN</span>
              <p className="font-semibold">{book.isbn || 'Serene Digital'}</p>
            </div>
          </div>
        </div>

        {/* Details & Edition Selector */}
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
            <span>{book.genre}</span>
            {book.review_count > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-500">
                <Star className="h-3.5 w-3.5 fill-amber-400" />
                {book.average_rating.toFixed(1)} ({book.review_count} reviews)
              </span>
            )}
          </div>

          <h1 className="font-editorial mt-2 text-3xl font-semibold sm:text-4xl">{book.title}</h1>
          {book.subtitle && (
            <p className="mt-1 text-lg" style={{ color: 'var(--text-muted)' }}>
              {book.subtitle}
            </p>
          )}
          <p className="mt-2 text-sm font-medium">
            by <span className="underline decoration-dotted">{book.author}</span>
          </p>

          <p className="mt-5 text-base leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {book.description}
          </p>

          {/* Edition Cards */}
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSelectedFormat('digital')}
              className="flex flex-col rounded-2xl border p-4 text-left transition"
              style={{
                borderColor:
                  selectedFormat === 'digital' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                backgroundColor:
                  selectedFormat === 'digital' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Tablet className="h-4 w-4" />
                  Soft Copy (Web Reader)
                </span>
                <span className="text-base font-bold">{formatINR(book.digital_price_paise)}</span>
              </div>
              <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Instant unlock in My Library. Read all {book.chapter_count} chapters with Light/Sepia/Dark themes &amp; bookmarks.
              </p>
              {book.in_library && (
                <span
                  className="mt-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Check className="h-3 w-3" /> Owned in Library
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSelectedFormat('physical')}
              className="flex flex-col rounded-2xl border p-4 text-left transition"
              style={{
                borderColor:
                  selectedFormat === 'physical' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                backgroundColor:
                  selectedFormat === 'physical' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Package className="h-4 w-4" />
                  Physical Print Edition
                </span>
                <span className="text-base font-bold">{formatINR(book.physical_price_paise)}</span>
              </div>
              <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {book.stock_quantity > 0
                  ? `${book.stock_quantity} copies ready to ship. Free delivery over ₹499.`
                  : 'Currently out of stock.'}
              </p>
            </button>
          </div>

          {/* Actions */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {selectedFormat === 'physical' && book.stock_quantity > 0 && (
              <div
                className="inline-flex items-center rounded-xl border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setPhysicalQty((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 text-sm font-semibold"
                >
                  -
                </button>
                <span className="px-3 text-sm font-semibold">{physicalQty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setPhysicalQty((q) => Math.min(book.stock_quantity, q + 1))}
                  className="px-3 py-2 text-sm font-semibold"
                >
                  +
                </button>
              </div>
            )}

            {alreadyOwnedDigital ? (
              <Link
                to={`/read/${book.slug}/1`}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <BookOpen className="h-4 w-4" />
                Read Now in My Library
              </Link>
            ) : (
              <button
                type="button"
                disabled={adding || outOfStock}
                onClick={handleAddToCart}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <ShoppingBag className="h-4 w-4" />
                {outOfStock
                  ? 'Out of Stock'
                  : adding
                    ? 'Adding...'
                    : `Add ${selectedFormat === 'digital' ? 'Soft Copy' : 'Print'} to Cart`}
              </button>
            )}

            <Link
              to={`/read/${book.slug}/1`}
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition hover:opacity-85"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <BookOpen className="h-4 w-4" />
              {book.in_library ? 'Open Web Reader' : 'Read Chapter 1 Preview'}
            </Link>

            <button
              type="button"
              onClick={handleWishlist}
              aria-pressed={book.in_wishlist}
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition hover:opacity-85"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <Heart
                className="h-4 w-4"
                fill={book.in_wishlist ? 'currentColor' : 'none'}
                style={{ color: book.in_wishlist ? '#c93b2b' : 'inherit' }}
              />
              <span>{book.in_wishlist ? 'Saved' : 'Save Book'}</span>
            </button>
          </div>

          {/* Chapters Table of Contents */}
          <section className="mt-10">
            <h2 className="font-editorial text-2xl font-semibold">Chapters &amp; Preview</h2>
            <div
              className="mt-3 divide-y rounded-2xl border"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              {book.chapters.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                        Chapter {ch.chapter_number}
                      </span>
                      {ch.is_free_preview && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                        >
                          Free Preview
                        </span>
                      )}
                    </div>
                    <p className="font-medium">{ch.title}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {ch.reading_time_minutes} min read
                    </p>
                  </div>

                  {ch.is_unlocked ? (
                    <Link
                      to={`/read/${book.slug}/${ch.chapter_number}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      Read
                    </Link>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Soft Copy
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Reviews */}
          <section className="mt-10">
            <h2 className="font-editorial text-2xl font-semibold">Reader Reflections</h2>

            <form
              onSubmit={handleSubmitReview}
              className="mt-4 rounded-2xl border p-5"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <h3 className="text-sm font-semibold">
                {user ? 'Share your review' : 'Sign in to leave a review'}
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="review-rating" className="mb-1 block text-xs font-medium">
                    Rating
                  </label>
                  <select
                    id="review-rating"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="serene-input"
                  >
                    <option value={5}>5 Stars — Extraordinary</option>
                    <option value={4}>4 Stars — Thoughtful &amp; Recommended</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Not for me</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="review-title" className="mb-1 block text-xs font-medium">
                    Headline
                  </label>
                  <input
                    id="review-title"
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Sum up your impression"
                    className="serene-input"
                  />
                </div>
              </div>
              <div className="mt-3">
                <label htmlFor="review-comment" className="mb-1 block text-xs font-medium">
                  Your reflection
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  required
                  minLength={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="What stayed with you from this book?"
                  className="serene-input"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="mt-3 rounded-xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {user ? (submittingReview ? 'Saving...' : 'Publish Review') : 'Sign in to Review'}
              </button>
            </form>

            <div className="mt-5 space-y-3">
              {book.reviews.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  No reviews yet. Be the first reader to share a reflection.
                </p>
              ) : (
                book.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border p-4"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{rev.user_name}</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {formatDate(rev.created_at)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-amber-400">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-amber-400" />
                      ))}
                      {rev.title && (
                        <span className="ml-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {rev.title}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {rev.comment}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
