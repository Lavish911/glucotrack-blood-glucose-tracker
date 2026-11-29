import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-soft-neutral px-4 text-center">
      <p className="font-heading text-6xl font-bold text-forest">404</p>
      <h1 className="mt-3 font-heading text-xl font-semibold text-ink">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 rounded-lg bg-forest px-5 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2"
      >
        Go to dashboard
      </Link>
    </div>
  );
}
