/**
 * Extracts a safe in-app redirect path from router location state.
 * Defaults to '/dashboard' and blocks external or auth-loop targets.
 */
export function getSafeRedirectTarget(locationState) {
  const fromLocation = locationState?.from;
  const pathname = fromLocation?.pathname;

  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname === '/login' ||
    pathname === '/register'
  ) {
    return '/dashboard';
  }

  return `${pathname}${fromLocation.search || ''}${fromLocation.hash || ''}`;
}
