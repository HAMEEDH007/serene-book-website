import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        showToast('Welcome back to Serene Book.', 'success');
      } else {
        await register(name, email, password);
        showToast('Account created! Your shelf is ready.', 'success');
      }
      navigate(redirectTo);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setFormError(null);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div
        className="rounded-3xl border p-6 sm:p-8"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="text-center">
          <span
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <BookOpen className="h-5 w-5" />
          </span>
          <h1 className="font-editorial mt-3 text-2xl font-semibold">
            {mode === 'login' ? 'Welcome Back, Reader' : 'Create Your Reading Account'}
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Sync your saved books, digital library, and physical orders.
          </p>
        </div>

        <div
          className="mt-6 grid grid-cols-2 rounded-xl p-1 text-xs font-semibold"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setFormError(null);
            }}
            className="rounded-lg py-2 transition"
            style={{
              backgroundColor: mode === 'login' ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setFormError(null);
            }}
            className="rounded-lg py-2 transition"
            style={{
              backgroundColor: mode === 'register' ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-semibold">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                name="name"
                autoComplete="name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aanya Sharma"
                className="serene-input"
              />
              <div className="field-error-msg">Please enter at least 2 characters for your name.</div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-semibold">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@serenebook.in"
              className="serene-input"
            />
            <div className="field-error-msg">Enter a valid email address (e.g. you@example.com).</div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-semibold">
              Password
            </label>
            {mode === 'register' && (
              <p className="mb-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Use at least 8 characters.
              </p>
            )}
            <input
              id="auth-password"
              type="password"
              name="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="serene-input"
            />
            <div className="field-error-msg">
              {mode === 'register'
                ? 'Password must be at least 8 characters long.'
                : 'Please enter your password.'}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: '#c93b2b',
                backgroundColor: 'light-dark(#fdecea, #3c1e1b)',
              }}
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        {/* Quick Demo Credentials */}
        <div
          className="mt-6 border-t pt-4 text-xs"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <p className="font-semibold">Quick Demo Accounts:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo('reader@serenebook.in', 'SereneReader!2026')}
              className="rounded-lg border px-2.5 py-1.5 font-medium hover:opacity-85"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
            >
              Fill Demo Reader
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin@serenebook.in', 'SereneAdmin!2026')}
              className="rounded-lg border px-2.5 py-1.5 font-medium hover:opacity-85"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
            >
              Fill Demo Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
