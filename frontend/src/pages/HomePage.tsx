import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Search, Sparkles, Truck, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { BookCard } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { BookListItem } from '../types';

export function HomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [books, setBooks] = useState<BookListItem[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');
  const [maxPriceRupees, setMaxPriceRupees] = useState<string>('');
  const [sort, setSort] = useState('featured');

  useEffect(() => {
    api.books.genres().then(setGenres).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      const maxPaise =
        maxPriceRupees && Number(maxPriceRupees) > 0
          ? Math.round(Number(maxPriceRupees) * 100)
          : undefined;
      api.books
        .list({
          q: search.trim() || undefined,
          genre: selectedGenre,
          format: formatFilter,
          max_price_paise: maxPaise,
          sort,
        })
        .then(setBooks)
        .catch(() => showToast('Could not load book catalog.', 'error'))
        .finally(() => setLoading(false));
    }, 180);

    return () => window.clearTimeout(timer);
  }, [search, selectedGenre, formatFilter, maxPriceRupees, sort, user, showToast]);

  const handleToggleWishlist = async (bookId: number) => {
    if (!user) {
      showToast('Please sign in to save books to your wishlist.', 'info');
      navigate('/auth');
      return;
    }
    try {
      const res = await api.shelf.toggleWishlist(bookId);
      setBooks((prev) =>
        prev.map((b) => (b.id === bookId ? { ...b, in_wishlist: res.in_wishlist } : b))
      );
      showToast(
        res.in_wishlist ? 'Saved to your wishlist.' : 'Removed from saved books.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update wishlist.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Editorial Hero */}
      <section
        className="relative overflow-hidden rounded-3xl border px-6 py-10 sm:px-10 sm:py-14"
        style={{
          borderColor: 'var(--border-subtle)',
          background:
            'linear-gradient(135deg, var(--bg-surface) 0%, var(--accent-soft) 100%)',
        }}
      >
        <div className="max-w-2xl">
          <p
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            Curated Print &amp; Serene Digital Press
          </p>
          <h1 className="font-editorial mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
            Unhurried books for quiet mornings and thoughtful shelves.
          </h1>
          <p className="mt-4 text-base leading-relaxed sm:text-lg" style={{ color: 'var(--text-muted)' }}>
            Order tactile print editions delivered to your door, or unlock soft copies for
            distraction-free reading in our serene web sanctuary. Preview Chapter 1 of any book free.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <BookOpen className="h-4 w-4" />
              Browse the Collection
            </a>
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition hover:opacity-85"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              Open My Library
            </Link>
          </div>
        </div>

        <div
          className="mt-8 grid gap-4 border-t pt-6 text-xs sm:grid-cols-3"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>Free Chapter 1 preview &amp; Light / Sepia / Dark web reader</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Truck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>₹49 flat shipping on print books — free over ₹499</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>Unified cart with Sandbox &amp; Stripe-ready checkout</span>
          </div>
        </div>
      </section>

      {/* Filters & Search */}
      <section id="catalog" className="mt-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-semibold sm:text-3xl">
              The Reading Catalog
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {books.length} {books.length === 1 ? 'edition' : 'editions'} available
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
            <div className="relative min-w-[230px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, author, topic..."
                aria-label="Search books"
                className="serene-input pl-9"
              />
            </div>

            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              aria-label="Filter by format"
              className="serene-input sm:w-auto"
            >
              <option value="all">All Formats</option>
              <option value="digital">Soft Copy (Web Reader)</option>
              <option value="physical">Physical Print In Stock</option>
            </select>

            <select
              value={maxPriceRupees}
              onChange={(e) => setMaxPriceRupees(e.target.value)}
              aria-label="Maximum price"
              className="serene-input sm:w-auto"
            >
              <option value="">Any Price</option>
              <option value="250">Under ₹250</option>
              <option value="450">Under ₹450</option>
              <option value="600">Under ₹600</option>
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort books"
              className="serene-input sm:w-auto"
            >
              <option value="featured">Curated Featured</option>
              <option value="rating">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Releases</option>
            </select>
          </div>
        </div>

        {/* Genre Chips */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedGenre('all')}
            className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor:
                selectedGenre === 'all' ? 'var(--accent-primary)' : 'var(--bg-surface)',
              color: selectedGenre === 'all' ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            All Genres
          </button>
          {genres.map((genre) => {
            const active = selectedGenre.toLowerCase() === genre.toLowerCase();
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: active ? '#ffffff' : 'var(--text-primary)',
                }}
              >
                {genre}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-96 animate-pulse rounded-2xl border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div
            className="mt-10 rounded-2xl border p-10 text-center"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <p className="font-editorial text-xl font-semibold">No books match those filters.</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
              Try clearing your search keyword or switching format filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedGenre('all');
                setFormatFilter('all');
                setMaxPriceRupees('');
              }}
              className="mt-4 rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onToggleWishlist={handleToggleWishlist}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
