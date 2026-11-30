import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Readings', to: '/readings' },
];

/**
 * Authenticated application shell with GlucoTrack branding, responsive navigation,
 * authenticated user's name, logout button, and main content area.
 */
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-warm-white text-ink">
      {/* Header */}
      <header className="border-b border-border-subtle bg-warm-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          {/* Left: Brand + Desktop Navigation */}
          <div className="flex items-center gap-6 md:gap-8">
            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 rounded-md"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest"
                aria-hidden="true"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 32 32"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 18.5h4.5l2.7-7 4 11 3-7H26"
                    stroke="#E8DCC4"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="26" cy="15.5" r="2.2" fill="#FFFFFF" />
                </svg>
              </span>
              <span className="font-heading text-lg font-bold tracking-tight text-forest">
                GlucoTrack
              </span>
            </Link>

            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1.5">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `font-heading rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-sand/65 font-semibold text-forest'
                        : 'text-ink-muted hover:bg-soft-neutral hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right: User Identity + Logout + Mobile Nav Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {user?.name && (
              <div className="flex items-center gap-2 rounded-lg bg-soft-neutral px-3 py-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-muted-green"
                  aria-hidden="true"
                />
                <span
                  className="max-w-[110px] truncate text-sm font-medium text-ink sm:max-w-[180px]"
                  title={user.name}
                >
                  {user.name}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex rounded-lg border border-border-subtle bg-warm-white px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-soft-neutral hover:text-forest focus:outline-none focus:ring-2 focus:ring-forest/25"
            >
              Logout
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex items-center justify-center rounded-lg border border-border-subtle p-2 text-ink hover:bg-soft-neutral focus:outline-none focus:ring-2 focus:ring-forest/25 md:hidden"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                {mobileMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    d="M5 5l10 10M15 5L5 15"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    d="M3 5.5h14M3 10h14M3 14.5h14"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Responsive Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-panel"
            className="border-t border-border-subtle bg-soft-neutral/60 px-4 py-3 md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `font-heading flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-sand/75 font-semibold text-forest'
                        : 'text-ink-muted hover:bg-warm-white hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex min-h-[44px] w-full items-center rounded-lg border border-border-subtle bg-warm-white px-3 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-sand-subtle hover:text-forest sm:hidden"
              >
                Logout
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-border-subtle bg-warm-white">
        <div className="mx-auto max-w-5xl px-4 py-4 text-center text-xs text-ink-muted sm:px-6">
          <span className="font-medium text-ink">GlucoTrack — Blood Glucose Tracker</span>
          <span className="hidden sm:inline"> · </span>
          <span className="block sm:inline">
            Track your readings. Understand your trends. Stay informed.
          </span>
        </div>
      </footer>
    </div>
  );
}
