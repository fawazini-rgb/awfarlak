// The home-screen icon (web app manifest). iPhones deliver notifications only to a site opened from its icon.
// The icon app starts with none of the browser's storage, so its first address carries what this browser already has:
// k = the owner's view key while the site is hidden, d = this device's id, so what it follows moves along (alerts.ts).
export const config = { runtime: 'edge' };

export default function handler(request: Request): Response {
  const q = new URL(request.url).searchParams;
  const start = new URLSearchParams();
  const k = q.get('k') ?? '', d = q.get('d') ?? '';
  if (/^[\w-]{1,64}$/.test(k)) start.set('k', k);
  if (/^[0-9a-f-]{36}$/.test(d)) start.set('d', d);
  return new Response(JSON.stringify({
    id: '/', name: 'أوفر لكم', short_name: 'أوفر لكم', lang: 'ar', dir: 'rtl', scope: '/', display: 'standalone',
    start_url: start.size ? `/?${start}` : '/', background_color: '#0B2545', theme_color: '#0B2545',
    icons: [{ src: '/icons/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
  }), { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'private, no-store' } });
}
