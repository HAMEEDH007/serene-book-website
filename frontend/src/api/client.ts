import type {
  AdminStats,
  AuthResponse,
  BookDetail,
  BookFormat,
  BookListItem,
  Bookmark,
  CartResponse,
  ChapterDetail,
  ChapterSummary,
  CheckoutResponse,
  LibraryItem,
  Order,
  ReadingProgress,
  Review,
  ShippingAddress,
  User,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE?.replace(/\/$/, '') ?? '';
const TOKEN_KEY = 'serene_token';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, detail);
  }

  return data as T;
}

export const api = {
  auth: {
    register: (payload: { name: string; email: string; password: string }) =>
      request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload: { email: string; password: string }) =>
      request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    me: () => request<User>('/api/auth/me'),
  },
  books: {
    genres: () => request<string[]>('/api/books/genres'),
    list: (params: Record<string, string | number | boolean | undefined> = {}) => {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '' && v !== 'all') {
          qs.set(k, String(v));
        }
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<BookListItem[]>(`/api/books${suffix}`);
    },
    detail: (slug: string) => request<BookDetail>(`/api/books/${encodeURIComponent(slug)}`),
    chapters: (slug: string) => request<ChapterSummary[]>(`/api/books/${encodeURIComponent(slug)}/chapters`),
    readChapter: (slug: string, chapterNumber: number) =>
      request<ChapterDetail>(`/api/books/${encodeURIComponent(slug)}/chapters/${chapterNumber}`),
    submitReview: (slug: string, payload: { rating: number; title: string; comment: string }) =>
      request<Review>(`/api/books/${encodeURIComponent(slug)}/reviews`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
  shelf: {
    wishlist: () => request<BookListItem[]>('/api/wishlist'),
    toggleWishlist: (bookId: number) =>
      request<{ book_id: number; in_wishlist: boolean }>(`/api/wishlist/${bookId}/toggle`, { method: 'POST' }),
    library: () => request<LibraryItem[]>('/api/library'),
    getProgress: (bookId: number) => request<ReadingProgress | null>(`/api/progress/${bookId}`),
    saveProgress: (bookId: number, payload: { current_chapter_number: number; scroll_percent: number }) =>
      request<ReadingProgress>(`/api/progress/${bookId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    bookmarks: (bookId?: number) =>
      request<Bookmark[]>(bookId ? `/api/bookmarks?book_id=${bookId}` : '/api/bookmarks'),
    addBookmark: (payload: { book_id: number; chapter_number: number; note: string; excerpt: string }) =>
      request<Bookmark>('/api/bookmarks', { method: 'POST', body: JSON.stringify(payload) }),
    deleteBookmark: (bookmarkId: number) =>
      request<void>(`/api/bookmarks/${bookmarkId}`, { method: 'DELETE' }),
  },
  cart: {
    get: () => request<CartResponse>('/api/cart'),
    add: (book_id: number, format: BookFormat, quantity = 1) =>
      request<CartResponse>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ book_id, format, quantity }),
      }),
    update: (itemId: number, quantity: number) =>
      request<CartResponse>(`/api/cart/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      }),
    remove: (itemId: number) => request<CartResponse>(`/api/cart/items/${itemId}`, { method: 'DELETE' }),
    clear: () => request<CartResponse>('/api/cart', { method: 'DELETE' }),
    merge: (items: Array<{ book_id: number; format: BookFormat; quantity: number }>) =>
      request<CartResponse>('/api/cart/merge', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }),
  },
  orders: {
    list: () => request<Order[]>('/api/orders'),
    detail: (orderNumber: string) => request<Order>(`/api/orders/${encodeURIComponent(orderNumber)}`),
    checkout: (payload: {
      payment_provider: 'sandbox' | 'stripe';
      simulate_outcome?: 'success' | 'decline';
      shipping_address: ShippingAddress | null;
    }) =>
      request<CheckoutResponse>('/api/orders/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    verifyStripe: (session_id: string) =>
      request<Order>('/api/payments/stripe/verify', {
        method: 'POST',
        body: JSON.stringify({ session_id }),
      }),
  },
  admin: {
    stats: () => request<AdminStats>('/api/admin/stats'),
    books: () => request<BookListItem[]>('/api/admin/books'),
    createBook: (payload: Record<string, unknown>) =>
      request<BookListItem>('/api/admin/books', { method: 'POST', body: JSON.stringify(payload) }),
    updateBook: (bookId: number, payload: Record<string, unknown>) =>
      request<BookListItem>(`/api/admin/books/${bookId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteBook: (bookId: number) => request<void>(`/api/admin/books/${bookId}`, { method: 'DELETE' }),
    chapters: (bookId: number) => request<ChapterDetail[]>(`/api/admin/books/${bookId}/chapters`),
    createChapter: (bookId: number, payload: Record<string, unknown>) =>
      request<ChapterDetail>(`/api/admin/books/${bookId}/chapters`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateChapter: (chapterId: number, payload: Record<string, unknown>) =>
      request<ChapterDetail>(`/api/admin/chapters/${chapterId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    deleteChapter: (chapterId: number) => request<void>(`/api/admin/chapters/${chapterId}`, { method: 'DELETE' }),
    orders: () => request<Order[]>('/api/admin/orders'),
    updateOrderStatus: (orderId: number, status: string) =>
      request<Order>(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },
};
