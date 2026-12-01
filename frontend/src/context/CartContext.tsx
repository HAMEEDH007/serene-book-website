import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../api/client';
import type { BookFormat, BookListItem, CartItem, CartQuote } from '../types';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'serene_guest_cart_v1';
const FLAT_SHIPPING_PAISE = 4900;
const FREE_SHIPPING_THRESHOLD_PAISE = 49900;
const DIGITAL_GST_RATE = 0.05;

interface GuestCartRecord {
  book_id: number;
  slug: string;
  title: string;
  author: string;
  cover_image: string;
  format: BookFormat;
  quantity: number;
  unit_price_paise: number;
  stock_quantity: number;
}

function readGuestCart(): GuestCartRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: GuestCartRecord[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore storage errors
  }
}

function computeGuestQuote(items: CartItem[]): CartQuote {
  let physicalSubtotal = 0;
  let digitalSubtotal = 0;
  let hasPhysical = false;
  let hasDigital = false;

  for (const item of items) {
    if (item.format === 'physical') {
      hasPhysical = true;
      physicalSubtotal += item.line_total_paise;
    } else {
      hasDigital = true;
      digitalSubtotal += item.line_total_paise;
    }
  }

  const subtotal = physicalSubtotal + digitalSubtotal;
  const shipping =
    hasPhysical && physicalSubtotal < FREE_SHIPPING_THRESHOLD_PAISE ? FLAT_SHIPPING_PAISE : 0;
  const freeRemaining =
    hasPhysical && physicalSubtotal < FREE_SHIPPING_THRESHOLD_PAISE
      ? FREE_SHIPPING_THRESHOLD_PAISE - physicalSubtotal
      : 0;
  const gst = Math.round(digitalSubtotal * DIGITAL_GST_RATE);

  return {
    physical_subtotal_paise: physicalSubtotal,
    digital_subtotal_paise: digitalSubtotal,
    subtotal_paise: subtotal,
    shipping_paise: shipping,
    gst_paise: gst,
    total_paise: subtotal + shipping + gst,
    has_physical_items: hasPhysical,
    has_digital_items: hasDigital,
    free_shipping_remaining_paise: freeRemaining,
  };
}

interface CartContextValue {
  items: CartItem[];
  quote: CartQuote;
  stripeEnabled: boolean;
  totalCount: number;
  loading: boolean;
  refreshCart: () => Promise<void>;
  addToCart: (book: BookListItem, format: BookFormat, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [serverItems, setServerItems] = useState<CartItem[]>([]);
  const [serverQuote, setServerQuote] = useState<CartQuote>(() => computeGuestQuote([]));
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [guestItems, setGuestItems] = useState<GuestCartRecord[]>(() => readGuestCart());
  const [loading, setLoading] = useState(false);

  const syncFromServer = useCallback(async () => {
    setLoading(true);
    try {
      const pendingGuest = readGuestCart();
      if (pendingGuest.length > 0) {
        const merged = await api.cart.merge(
          pendingGuest.map((g) => ({
            book_id: g.book_id,
            format: g.format,
            quantity: g.quantity,
          }))
        );
        writeGuestCart([]);
        setGuestItems([]);
        setServerItems(merged.items);
        setServerQuote(merged.quote);
        setStripeEnabled(merged.stripe_enabled);
      } else {
        const res = await api.cart.get();
        setServerItems(res.items);
        setServerQuote(res.quote);
        setStripeEnabled(res.stripe_enabled);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      void syncFromServer();
    } else {
      setServerItems([]);
      setGuestItems(readGuestCart());
    }
  }, [user, authLoading, syncFromServer]);

  const mappedGuestItems: CartItem[] = useMemo(
    () =>
      guestItems.map((g, idx) => ({
        id: -(idx + 1) - g.book_id * 10 - (g.format === 'physical' ? 1 : 2),
        book_id: g.book_id,
        slug: g.slug,
        title: g.title,
        author: g.author,
        cover_image: g.cover_image,
        format: g.format,
        quantity: g.format === 'digital' ? 1 : g.quantity,
        unit_price_paise: g.unit_price_paise,
        line_total_paise: g.unit_price_paise * (g.format === 'digital' ? 1 : g.quantity),
        stock_quantity: g.stock_quantity,
      })),
    [guestItems]
  );

  const items = user ? serverItems : mappedGuestItems;
  const quote = useMemo(
    () => (user ? serverQuote : computeGuestQuote(mappedGuestItems)),
    [user, serverQuote, mappedGuestItems]
  );

  const totalCount = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const refreshCart = useCallback(async () => {
    if (user) {
      await syncFromServer();
    } else {
      setGuestItems(readGuestCart());
    }
  }, [user, syncFromServer]);

  const addToCart = useCallback(
    async (book: BookListItem, format: BookFormat, quantity = 1) => {
      if (user) {
        const res = await api.cart.add(book.id, format, quantity);
        setServerItems(res.items);
        setServerQuote(res.quote);
        setStripeEnabled(res.stripe_enabled);
        return;
      }

      if (format === 'physical' && book.stock_quantity <= 0) {
        throw new Error('Physical edition is currently out of stock.');
      }

      setGuestItems((prev) => {
        const existingIdx = prev.findIndex((i) => i.book_id === book.id && i.format === format);
        const unitPrice = format === 'physical' ? book.physical_price_paise : book.digital_price_paise;
        let next: GuestCartRecord[];
        if (existingIdx >= 0) {
          next = prev.map((entry, idx) => {
            if (idx !== existingIdx) return entry;
            if (format === 'digital') return entry;
            const desired = Math.min(entry.quantity + quantity, book.stock_quantity);
            return { ...entry, quantity: desired, stock_quantity: book.stock_quantity };
          });
        } else {
          next = [
            ...prev,
            {
              book_id: book.id,
              slug: book.slug,
              title: book.title,
              author: book.author,
              cover_image: book.cover_image,
              format,
              quantity: format === 'digital' ? 1 : Math.min(quantity, book.stock_quantity),
              unit_price_paise: unitPrice,
              stock_quantity: book.stock_quantity,
            },
          ];
        }
        writeGuestCart(next);
        return next;
      });
    },
    [user]
  );

  const updateQuantity = useCallback(
    async (itemId: number, quantity: number) => {
      if (user) {
        const res = await api.cart.update(itemId, quantity);
        setServerItems(res.items);
        setServerQuote(res.quote);
        return;
      }
      setGuestItems((prev) => {
        const next = prev.map((g, idx) => {
          const syntheticId = -(idx + 1) - g.book_id * 10 - (g.format === 'physical' ? 1 : 2);
          if (syntheticId !== itemId) return g;
          if (g.format === 'digital') return g;
          return { ...g, quantity: Math.max(1, Math.min(quantity, g.stock_quantity)) };
        });
        writeGuestCart(next);
        return next;
      });
    },
    [user]
  );

  const removeItem = useCallback(
    async (itemId: number) => {
      if (user) {
        const res = await api.cart.remove(itemId);
        setServerItems(res.items);
        setServerQuote(res.quote);
        return;
      }
      setGuestItems((prev) => {
        const next = prev.filter((g, idx) => {
          const syntheticId = -(idx + 1) - g.book_id * 10 - (g.format === 'physical' ? 1 : 2);
          return syntheticId !== itemId;
        });
        writeGuestCart(next);
        return next;
      });
    },
    [user]
  );

  const clearCart = useCallback(async () => {
    if (user) {
      const res = await api.cart.clear();
      setServerItems(res.items);
      setServerQuote(res.quote);
      return;
    }
    writeGuestCart([]);
    setGuestItems([]);
  }, [user]);

  return (
    <CartContext.Provider
      value={{
        items,
        quote,
        stripeEnabled,
        totalCount,
        loading,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
