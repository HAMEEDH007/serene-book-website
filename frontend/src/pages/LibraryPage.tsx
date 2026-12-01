import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark as BookmarkIcon, BookOpen, Library, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Bookmark, LibraryItem } from '../types';
import { formatDate, resolveAssetUrl } from '../utils/format';

export function LibraryPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([api.shelf.library(), api.shelf.bookmarks()])
      .then(([lib, bms]) => {
        setItems(lib);
        setBookmarks(bms);
      })
      .catch(() => showToast('Could not load your library.', 'error'))
      .finally(() => setLoading(false));
  }, [user, authLoading, showToast]);

  const handleDeleteBookmark = async (id: number) => {
    try {
      await api.shelf.deleteBookmark(id);
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
    } catch {
      showToast('Failed to remove bookmark.', 'error');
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
        <Library className="mx-auto h-12 w-12" style={{ color: 'var(--accent-primary)' }} />
        <h1 className="font-editorial mt-4 text-3xl font-semibold">Your Digital Bookshelf</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          Sign in to access your purchased soft copies, reading progress, and bookmarks.
        </p>
        <Link
          to="/auth"
          className="mt-6 inline-block rounded-xl px-5 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Sign in to Open Library
        </Link>
      </div>
    );
  }

  const bookMap = new Map(items.map((item) => [item.book_id, item]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">My Digital Library</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            {items.length} {items.length === 1 ? 'soft copy' : 'soft copies'} unlocked for serene web reading
          </p>
        </div>
        <Link
          to="/"
          className="rounded-xl border px-4 py-2 text-sm font-semibold"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          Discover More Books
        </Link>
      </div>

      {items.length === 0 ? (
        <div
          className="mt-8 rounded-2xl border p-10 text-center"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <BookOpen className="mx-auto h-10 w-10" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="font-editorial mt-3 text-xl font-semibold">Your shelf is waiting</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Purchase any book&apos;s Soft Copy edition to read all chapters anytime in your browser.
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
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.book_id}
              className="flex gap-4 rounded-2xl border p-4"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <Link to={`/read/${item.slug}/${item.current_chapter_number}`} className="shrink-0">
                <img
                  src={resolveAssetUrl(item.cover_image)}
                  alt={`${item.title} cover`}
                  className="h-40 w-28 rounded-xl object-cover shadow-sm"
                />
              </Link>
              <div className="flex flex-1 flex-col">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                  {item.genre}
                </span>
                <Link to={`/books/${item.slug}`} className="hover:underline">
                  <h2 className="font-editorial mt-0.5 text-xl font-semibold">{item.title}</h2>
                </Link>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  by {item.author} &bull; Unlocked {formatDate(item.acquired_at)}
                </p>

                <div className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Reading Chapter {item.current_chapter_number} of {item.chapter_count} ({Math.round(item.scroll_percent)}%)
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(6, Math.round((item.current_chapter_number / Math.max(1, item.chapter_count)) * 100))}%`,
                        backgroundColor: 'var(--accent-primary)',
                      }}
                    />
                  </div>
                </div>

                <div className="mt-auto pt-3">
                  <Link
                    to={`/read/${item.slug}/${item.current_chapter_number}`}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {item.last_read_at ? `Resume Chapter ${item.current_chapter_number}` : 'Start Reading'}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bookmarks section */}
      {bookmarks.length > 0 && (
        <section className="mt-12">
          <h2 className="font-editorial flex items-center gap-2 text-2xl font-semibold">
            <BookmarkIcon className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            Saved Bookmarks &amp; Reading Notes
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {bookmarks.map((bm) => {
              const libBook = bookMap.get(bm.book_id);
              return (
                <div
                  key={bm.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div>
                    <p className="font-semibold">
                      {libBook ? libBook.title : `Book #${bm.book_id}`} — Chapter {bm.chapter_number}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {bm.note}
                    </p>
                    {libBook && (
                      <Link
                        to={`/read/${libBook.slug}/${bm.chapter_number}`}
                        className="mt-2 inline-block text-xs font-semibold underline"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        Jump to chapter
                      </Link>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteBookmark(bm.id)}
                    aria-label="Delete bookmark"
                    className="rounded-lg p-1.5 opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
