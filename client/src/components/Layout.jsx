import { Outlet } from 'react-router-dom';

function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="mx-auto max-w-5xl px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-indigo-600">Sweety</h1>
          <nav className="space-x-4 text-sm">
            {/* Navigation links will be added in later tasks */}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t bg-white">
        <div className="mx-auto max-w-5xl px-4 py-4 text-center text-xs text-gray-400">
          Sweety — Blood Glucose Tracker &middot; Kenpath Careers
        </div>
      </footer>
    </div>
  );
}

export default Layout;

