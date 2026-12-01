import { Link } from 'react-router-dom';
import { BookOpen, Heart, Star } from 'lucide-react';
import type { BookListItem } from '../types';
import { formatINR, resolveAssetUrl } from '../utils/format';

interface BookCardProps {
  book: BookListItem;
  onToggleWishlist?: (bookId: number) => void;
}

export function BookCard({ book, onToggleWishlist }: BookCardProps) {
  return (
    <article
      className="group flex flex-col overflow-hidden rounded-2xl border transition hover:-translate-y-0.5 hover:shadow-md"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="relative aspect-[7/10] w-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
        <Link to={`/books/${book.slug}`} className="block h-full w-full">
          <img
            src={resolveAssetUrl(book.cover_image)}
            alt={`${book.title} cover`}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        </Link>
        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(book.id)}
            aria-label={book.in_wishlist ? 'Remove from saved books' : 'Save book to wishlist'}
            aria-pressed={book.in_wishlist}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition hover:scale-105"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
            }}
          >
            <Heart
              className="h-4 w-4"
              fill={book.in_wishlist ? 'currentColor' : 'none'}
              style={{ color: book.in_wishlist ? '#c93b2b' : 'var(--text-primary)' }}
            />
          </button>
        )}
        {book.in_library && (
          <span
            className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            In Your Library
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span className="font-medium uppercase tracking-wider">{book.genre}</span>
          {book.review_count > 0 && (
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {book.average_rating.toFixed(1)} ({book.review_count})
            </span>
          )}
        </div>

        <Link to={`/books/${book.slug}`} className="hover:underline">
          <h3 className="font-editorial text-lg font-semibold leading-snug">{book.title}</h3>
        </Link>
        <p className="mt-0.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          {book.author}
        </p>

        <div
          className="mt-auto grid grid-cols-2 gap-2 border-t pt-3 text-xs"
          style={{ borderColor: 'var(--border-subtle)', marginTop: '1rem' }}
        >
          <div>
            <div style={{ color: 'var(--text-muted)' }}>Soft Copy</div>
            <div className="text-sm font-semibold">{formatINR(book.digital_price_paise)}</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)' }}>Print Edition</div>
            <div className="text-sm font-semibold">
              {book.stock_quantity > 0 ? formatINR(book.physical_price_paise) : 'Out of Stock'}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Link
            to={`/books/${book.slug}`}
            className="flex-1 rounded-xl px-3 py-2 text-center text-xs font-semibold text-white transition hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            View Editions
          </Link>
          <Link
            to={`/read/${book.slug}/1`}
            title="Read free Chapter 1 preview"
            className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Preview</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
