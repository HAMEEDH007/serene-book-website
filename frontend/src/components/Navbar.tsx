import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  Heart,
  Library,
  LogOut,
  Monitor,
  Moon,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  applyColorScheme,
  getStoredColorScheme,
  type ColorSchemePreference,
} from '../utils/theme';

export function Navbar() {
  const { user, logout } = useAuth();
  const { totalCount } = useCart();
  const [scheme, setScheme] = useState<ColorSchemePreference>(() => getStoredColorScheme());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') {
        const next = getStoredColorScheme();
        setScheme(next);
        applyColorScheme(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const cycleTheme = () => {
    const order: ColorSchemePreference[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(scheme) + 1) % order.length];
    setScheme(next);
    applyColorScheme(next);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'font-semibold' : 'opacity-80 hover:opacity-100'
    }`;

  return (
    <header
      className="no-print sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'color-mix(in srgb, var(--bg-page) 88%, transparent)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <span className="font-editorial text-xl font-semibold tracking-tight">Serene Book</span>
            <span className="hidden text-xs sm:block" style={{ color: 'var(--text-muted)' }}>
              Print &amp; Quiet Digital Press
            </span>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1 sm:gap-2">
          <NavLink to="/" end className={navLinkClass}>
            Catalog
          </NavLink>
          <NavLink to="/library" className={navLinkClass}>
            <Library className="h-4 w-4" />
            <span className="hidden sm:inline">My Library</span>
          </NavLink>
          <NavLink to="/wishlist" className={navLinkClass}>
            <Heart className="h-4 w-4" />
            <span className="hidden sm:inline">Saved</span>
          </NavLink>
          {user && (
            <NavLink to="/orders" className={navLinkClass}>
              <Package className="h-4 w-4" />
              <span className="hidden sm:inline">Orders</span>
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={navLinkClass}
              style={{ color: 'var(--accent-primary)' }}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${scheme} (click to cycle)`}
            aria-label={`Color theme: ${scheme}. Switch theme.`}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            {scheme === 'system' && <Monitor className="h-3.5 w-3.5" />}
            {scheme === 'light' && <Sun className="h-3.5 w-3.5" />}
            {scheme === 'dark' && <Moon className="h-3.5 w-3.5" />}
            <span className="hidden capitalize md:inline">{scheme}</span>
          </button>

          <Link
            to="/cart"
            className="relative inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            {totalCount > 0 && (
              <span
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {totalCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                to="/library"
                className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium md:inline-flex"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>{user.name.split(' ')[0]}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-80"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium text-white transition hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <UserIcon className="h-4 w-4" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
