import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer
      className="no-print mt-16 border-t py-10 text-sm"
      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-editorial text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Serene Book Website
          </p>
          <p className="mt-1 text-xs">
            Curated print editions shipped across India &amp; distraction-free digital reading.
          </p>
        </div>
        <div className="flex flex-wrap gap-5 text-xs font-medium">
          <Link to="/" className="hover:underline">Catalog</Link>
          <Link to="/library" className="hover:underline">My Library</Link>
          <Link to="/wishlist" className="hover:underline">Saved Books</Link>
          <Link to="/cart" className="hover:underline">Shopping Bag</Link>
          <Link to="/orders" className="hover:underline">Order Tracking</Link>
        </div>
      </div>
    </footer>
  );
}
