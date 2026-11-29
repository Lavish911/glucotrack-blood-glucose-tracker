import { useAuth } from '../contexts/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-green">
          Welcome{user?.name ? `, ${user.name}` : ''}
        </p>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-forest sm:text-3xl">
          Dashboard
        </h1>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-soft-neutral p-6 sm:p-10">
        <div className="max-w-xl space-y-3">
          <span className="inline-flex rounded-full bg-sand px-3 py-1 text-xs font-semibold text-forest">
            Overview
          </span>
          <h2 className="font-heading text-xl font-semibold text-ink">
            Your glucose dashboard is coming together.
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            Daily readings, monthly insights, and trend reports will appear here
            shortly.
          </p>
        </div>
      </div>
    </section>
  );
}
