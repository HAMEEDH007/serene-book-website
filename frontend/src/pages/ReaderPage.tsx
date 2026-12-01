import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { marked } from 'marked';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Lock,
  ShoppingBag,
  Trash2,
  Type,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { BookDetail, Bookmark, ChapterDetail, ChapterSummary } from '../types';
import { formatINR } from '../utils/format';
import { safeSetHTML } from '../utils/sanitize';

type PaperTheme = 'light' | 'sepia' | 'dark';

const PAPER_STYLES: Record<PaperTheme, { bg: string; text: string; border: string; muted: string }> = {
  light: { bg: '#FFFDF8', text: '#1F2421', border: '#E4DCCE', muted: '#5F6A64' },
  sepia: { bg: '#F4ECD8', text: '#3B2F23', border: '#DFCFAF', muted: '#6E5B47' },
  dark: { bg: '#151A17', text: '#E7E0D3', border: '#2A332E', muted: '#9CA8A0' },
};

const READER_PREF_KEY = 'serene_reader_prefs_v1';

export function ReaderPage() {
  const { slug, chapterNumber } = useParams<{ slug: string; chapterNumber?: string }>();
  const currentNum = Math.max(1, Number(chapterNumber ?? '1') || 1);
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [book, setBook] = useState<BookDetail | null>(null);
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [chapter, setChapter] = useState<ChapterDetail | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [bmNote, setBmNote] = useState('');
  const [showToc, setShowToc] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showTypography, setShowTypography] = useState(false);

  const [paperTheme, setPaperTheme] = useState<PaperTheme>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(READER_PREF_KEY) || '{}');
      return saved.paperTheme ?? 'sepia';
    } catch {
      return 'sepia';
    }
  });
  const [fontSizePx, setFontSizePx] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(READER_PREF_KEY) || '{}');
      return saved.fontSizePx ?? 19;
    } catch {
      return 19;
    }
  });
  const [fontFamily, setFontFamily] = useState<'serif' | 'sans'>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(READER_PREF_KEY) || '{}');
      return saved.fontFamily ?? 'serif';
    } catch {
      return 'serif';
    }
  });
  const [maxWidth, setMaxWidth] = useState<'focused' | 'wide'>('focused');

  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        READER_PREF_KEY,
        JSON.stringify({ paperTheme, fontSizePx, fontFamily })
      );
    } catch {
      // ignore storage errors
    }
  }, [paperTheme, fontSizePx, fontFamily]);

  const loadChapterData = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setLockedMessage(null);
    try {
      const [bookDetail, chList] = await Promise.all([
        api.books.detail(slug),
        api.books.chapters(slug),
      ]);
      setBook(bookDetail);
      setChapters(chList);

      try {
        const ch = await api.books.readChapter(slug, currentNum);
        setChapter(ch);
      } catch (err) {
        setChapter(null);
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setLockedMessage(err.message);
        } else {
          setLockedMessage('Unable to load this chapter.');
        }
      }

      if (user) {
        api.shelf
          .bookmarks(bookDetail.id)
          .then(setBookmarks)
          .catch(() => {});
      }
    } catch {
      setBook(null);
    } finally {
      setLoading(false);
    }
  }, [slug, currentNum, user]);

  useEffect(() => {
    void loadChapterData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [loadChapterData]);

  // Render sanitized Markdown into contentRef
  useEffect(() => {
    if (!chapter || !contentRef.current) return;
    const rawHtml = marked.parse(chapter.content_markdown, { async: false }) as string;
    void safeSetHTML(contentRef.current, rawHtml);
  }, [chapter]);

  // Track reading progress for signed-in users
  useEffect(() => {
    if (!user || !book || !chapter) return;

    const save = (percent: number) => {
      void api.shelf
        .saveProgress(book.id, {
          current_chapter_number: chapter.chapter_number,
          scroll_percent: Math.min(100, Math.max(0, Math.round(percent))),
        })
        .catch(() => {});
    };

    save(5);

    let timer: number | undefined;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 100;
        save(pct);
      }, 650);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [user, book, chapter]);

  const handleAddBookmark = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !book || !chapter) {
      showToast('Sign in to save bookmarks.', 'info');
      navigate('/auth');
      return;
    }
    try {
      const created = await api.shelf.addBookmark({
        book_id: book.id,
        chapter_number: chapter.chapter_number,
        note: bmNote.trim() || `Chapter ${chapter.chapter_number}: ${chapter.title}`,
        excerpt: chapter.title,
      });
      setBookmarks((prev) => [created, ...prev]);
      setBmNote('');
      showToast('Bookmark saved.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not save bookmark.', 'error');
    }
  };

  const handleDeleteBookmark = async (id: number) => {
    try {
      await api.shelf.deleteBookmark(id);
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
    } catch {
      showToast('Could not remove bookmark.', 'error');
    }
  };

  const handleBuySoftCopy = async () => {
    if (!book) return;
    try {
      await addToCart(book, 'digital', 1);
      showToast('Soft copy added to cart. Redirecting to cart...', 'success');
      navigate('/cart');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add soft copy.', 'error');
    }
  };

  const theme = PAPER_STYLES[paperTheme];
  const prevChapter = useMemo(
    () => chapters.find((c) => c.chapter_number === currentNum - 1),
    [chapters, currentNum]
  );
  const nextChapter = useMemo(
    () => chapters.find((c) => c.chapter_number === currentNum + 1),
    [chapters, currentNum]
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="h-80 animate-pulse rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-editorial text-3xl font-semibold">Book Not Found</h1>
        <Link to="/" className="mt-4 inline-block underline">Return to catalog</Link>
      </div>
    );
  }

  return (
    <div
      className="min-h-[calc(100vh-64px)] transition-colors duration-200"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Reader Toolbar */}
      <div
        className="sticky top-[57px] z-20 border-b backdrop-blur-md"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Link
              to={`/books/${book.slug}`}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:opacity-75"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{book.title}</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowToc((v) => !v);
                setShowBookmarks(false);
                setShowTypography(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{ borderColor: theme.border }}
            >
              <List className="h-3.5 w-3.5" />
              <span>Chapters</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTypography((v) => !v);
                setShowToc(false);
                setShowBookmarks(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{ borderColor: theme.border }}
            >
              <Type className="h-3.5 w-3.5" />
              <span>Appearance</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBookmarks((v) => !v);
                setShowToc(false);
                setShowTypography(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{ borderColor: theme.border }}
            >
              <BookmarkIcon className="h-3.5 w-3.5" />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
          </div>
        </div>

        {/* Collapsible Panels */}
        {showTypography && (
          <div
            className="border-t px-4 py-4"
            style={{ borderColor: theme.border }}
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Paper:</span>
                {(['light', 'sepia', 'dark'] as PaperTheme[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaperTheme(mode)}
                    className="rounded-lg border px-3 py-1.5 capitalize font-semibold"
                    style={{
                      borderColor: paperTheme === mode ? 'var(--accent-primary)' : theme.border,
                      backgroundColor: PAPER_STYLES[mode].bg,
                      color: PAPER_STYLES[mode].text,
                    }}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold">Type:</span>
                <button
                  type="button"
                  onClick={() => setFontFamily('serif')}
                  className="rounded-lg border px-2.5 py-1 font-editorial"
                  style={{
                    borderColor: fontFamily === 'serif' ? 'var(--accent-primary)' : theme.border,
                  }}
                >
                  Serif
                </button>
                <button
                  type="button"
                  onClick={() => setFontFamily('sans')}
                  className="rounded-lg border px-2.5 py-1"
                  style={{
                    borderColor: fontFamily === 'sans' ? 'var(--accent-primary)' : theme.border,
                  }}
                >
                  Sans
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold">Size:</span>
                <button
                  type="button"
                  onClick={() => setFontSizePx((s) => Math.max(15, s - 2))}
                  className="rounded-lg border px-2.5 py-1 font-semibold"
                  style={{ borderColor: theme.border }}
                >
                  A-
                </button>
                <span>{fontSizePx}px</span>
                <button
                  type="button"
                  onClick={() => setFontSizePx((s) => Math.min(26, s + 2))}
                  className="rounded-lg border px-2.5 py-1 font-semibold"
                  style={{ borderColor: theme.border }}
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setMaxWidth((w) => (w === 'focused' ? 'wide' : 'focused'))}
                  className="ml-2 rounded-lg border px-2.5 py-1 font-semibold"
                  style={{ borderColor: theme.border }}
                >
                  {maxWidth === 'focused' ? 'Wide' : 'Focused'}
                </button>
              </div>
            </div>
          </div>
        )}

        {showToc && (
          <div className="border-t px-4 py-4" style={{ borderColor: theme.border }}>
            <div className="mx-auto grid max-w-3xl gap-2 sm:grid-cols-2">
              {chapters.map((ch) => (
                <Link
                  key={ch.id}
                  to={`/read/${book.slug}/${ch.chapter_number}`}
                  onClick={() => setShowToc(false)}
                  className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                  style={{
                    borderColor:
                      ch.chapter_number === currentNum ? 'var(--accent-primary)' : theme.border,
                  }}
                >
                  <span className="truncate font-medium">
                    {ch.chapter_number}. {ch.title}
                  </span>
                  {!ch.is_unlocked && <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showBookmarks && (
          <div className="border-t px-4 py-4" style={{ borderColor: theme.border }}>
            <div className="mx-auto max-w-3xl">
              {user && chapter && (
                <form onSubmit={handleAddBookmark} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={bmNote}
                    onChange={(e) => setBmNote(e.target.value)}
                    placeholder={`Add bookmark note for Chapter ${chapter.chapter_number}...`}
                    className="serene-input flex-1 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Save Bookmark
                  </button>
                </form>
              )}
              <div className="mt-3 space-y-2">
                {bookmarks.length === 0 ? (
                  <p className="text-xs" style={{ color: theme.muted }}>
                    {user
                      ? 'No bookmarks yet for this book.'
                      : 'Sign in to save personal bookmarks and reading notes.'}
                  </p>
                ) : (
                  bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs"
                      style={{ borderColor: theme.border }}
                    >
                      <Link
                        to={`/read/${book.slug}/${bm.chapter_number}`}
                        onClick={() => setShowBookmarks(false)}
                        className="hover:underline"
                      >
                        <span className="font-semibold">Ch. {bm.chapter_number}:</span> {bm.note}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(bm.id)}
                        aria-label="Delete bookmark"
                        className="opacity-70 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Reading Canvas */}
      <main
        className="mx-auto px-5 py-12 sm:px-8"
        style={{
          maxWidth: maxWidth === 'focused' ? '44rem' : '58rem',
          fontFamily: fontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)',
          fontSize: `${fontSizePx}px`,
        }}
      >
        {chapter ? (
          <>
            <header className="mb-8 border-b pb-6 text-center" style={{ borderColor: theme.border }}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: theme.muted }}>
                Chapter {chapter.chapter_number} &bull; {chapter.reading_time_minutes} min read
                {chapter.is_free_preview && ' • Free Preview'}
              </p>
              <h1 className="font-editorial mt-3 text-3xl font-semibold sm:text-4xl">
                {chapter.title}
              </h1>
            </header>

            <div ref={contentRef} className="reader-prose" />

            <nav
              aria-label="Chapter pagination"
              className="mt-14 flex items-center justify-between border-t pt-6 text-sm"
              style={{ borderColor: theme.border }}
            >
              {prevChapter ? (
                <Link
                  to={`/read/${book.slug}/${prevChapter.chapter_number}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 font-semibold"
                  style={{ borderColor: theme.border }}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Ch. {prevChapter.chapter_number}</span>
                </Link>
              ) : (
                <span />
              )}

              {nextChapter ? (
                <Link
                  to={`/read/${book.slug}/${nextChapter.chapter_number}`}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <span>
                    Next: Ch. {nextChapter.chapter_number}
                    {!nextChapter.is_unlocked && ' (Locked)'}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to={`/books/${book.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Finish &amp; Review Book</span>
                </Link>
              )}
            </nav>
          </>
        ) : (
          <div
            className="rounded-3xl border p-8 text-center"
            style={{ borderColor: theme.border }}
          >
            <Lock className="mx-auto h-10 w-10" style={{ color: 'var(--accent-primary)' }} />
            <h1 className="font-editorial mt-4 text-2xl font-semibold">
              Chapter {currentNum} Is Part of the Full Soft Copy
            </h1>
            <p className="mt-2 text-sm" style={{ color: theme.muted }}>
              {lockedMessage ??
                'Purchase the soft copy to unlock every chapter, sync reading progress, and keep personal bookmarks.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
              <button
                type="button"
                onClick={handleBuySoftCopy}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <ShoppingBag className="h-4 w-4" />
                Buy Soft Copy ({formatINR(book.digital_price_paise)})
              </button>
              <Link
                to={`/read/${book.slug}/1`}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-3 font-semibold"
                style={{ borderColor: theme.border }}
              >
                Read Free Chapter 1
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
