export type BookFormat = 'physical' | 'digital';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'customer' | 'admin' | string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface BookListItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  description: string;
  genre: string;
  language: string;
  page_count: number;
  published_year: number;
  cover_image: string;
  cover_palette: string;
  physical_price_paise: number;
  digital_price_paise: number;
  stock_quantity: number;
  is_featured: boolean;
  is_published: boolean;
  average_rating: number;
  review_count: number;
  chapter_count: number;
  in_wishlist: boolean;
  in_library: boolean;
}

export interface ChapterSummary {
  id: number;
  chapter_number: number;
  title: string;
  reading_time_minutes: number;
  is_free_preview: boolean;
  is_unlocked: boolean;
}

export interface ChapterDetail {
  id: number;
  book_id: number;
  chapter_number: number;
  title: string;
  content_markdown: string;
  reading_time_minutes: number;
  is_free_preview: boolean;
}

export interface Review {
  id: number;
  user_id: number;
  user_name: string;
  rating: number;
  title: string;
  comment: string;
  created_at: string;
}

export interface BookDetail extends BookListItem {
  isbn: string;
  chapters: ChapterSummary[];
  reviews: Review[];
}

export interface LibraryItem {
  book_id: number;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  genre: string;
  cover_image: string;
  cover_palette: string;
  chapter_count: number;
  acquired_at: string;
  current_chapter_number: number;
  scroll_percent: number;
  last_read_at: string | null;
}

export interface ReadingProgress {
  book_id: number;
  current_chapter_number: number;
  scroll_percent: number;
  updated_at: string;
}

export interface Bookmark {
  id: number;
  book_id: number;
  chapter_number: number;
  note: string;
  excerpt: string;
  created_at: string;
}

export interface CartItem {
  id: number;
  book_id: number;
  slug: string;
  title: string;
  author: string;
  cover_image: string;
  format: BookFormat;
  quantity: number;
  unit_price_paise: number;
  line_total_paise: number;
  stock_quantity: number;
}

export interface CartQuote {
  physical_subtotal_paise: number;
  digital_subtotal_paise: number;
  subtotal_paise: number;
  shipping_paise: number;
  gst_paise: number;
  total_paise: number;
  has_physical_items: boolean;
  has_digital_items: boolean;
  free_shipping_remaining_paise: number;
}

export interface CartResponse {
  items: CartItem[];
  quote: CartQuote;
  stripe_enabled: boolean;
}

export interface ShippingAddress {
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export interface OrderItem {
  id: number;
  book_id: number | null;
  book_slug_snapshot: string;
  book_title_snapshot: string;
  book_author_snapshot: string;
  format: BookFormat;
  quantity: number;
  unit_price_paise: number;
  line_total_paise: number;
}

export interface Order {
  id: number;
  order_number: string;
  status: string;
  payment_provider: string;
  payment_status: string;
  payment_reference: string;
  has_physical_items: boolean;
  has_digital_items: boolean;
  subtotal_paise: number;
  shipping_paise: number;
  gst_paise: number;
  total_paise: number;
  shipping_name: string | null;
  shipping_phone: string | null;
  shipping_line1: string | null;
  shipping_line2: string | null;
  shipping_city: string | null;
  shipping_state: string | null;
  shipping_postal_code: string | null;
  shipping_country: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface CheckoutResponse {
  order: Order;
  redirect_url: string | null;
  message: string;
}

export interface AdminStats {
  total_books: number;
  total_orders: number;
  total_users: number;
  paid_revenue_paise: number;
  low_stock_books: number;
  pending_physical_orders: number;
}
