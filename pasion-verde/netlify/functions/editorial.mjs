import fallback from '../editorial-fallback.json' with { type: 'json' };

const ORIGIN = 'https://raw.githubusercontent.com/pasionverdelm/pasion-verde/editorial-published/';
const lastGood = new Map();
export function editorialPath(input) {
  const parts = input.replace(/^\/+|\/+$/g, '').split('/');
  if (parts[0] === '' || input === 'index.html') return 'index.html';
  if (parts[0] !== 'noticias') return null;
  if (parts.length === 1 || (parts.length === 2 && parts[1] === 'index.html')) return 'noticias/index.html';
  if (parts.length === 3 && parts[2] !== 'index.html') return null;
  if (parts.length > 3 || !/^[a-z0-9][a-z0-9_-]*$/i.test(parts[1])) return null;
  return `noticias/${parts[1]}/index.html`;
}
function htmlResponse(body, status = 200, cached = true) {
  return new Response(body, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cached ? 'public, max-age=0, must-revalidate' : 'no-store',
    'Netlify-CDN-Cache-Control': cached ? 'public, s-maxage=60' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  } });
}
export default async function editorial(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const url = new URL(request.url);
  const route = url.pathname.startsWith('/.netlify/functions/editorial')
    ? (url.searchParams.get('path') || 'index.html')
    : url.pathname;
  const path = editorialPath(route);
  if (!path) return htmlResponse(fallback['404.html'], 404, false);
  const isIndex = path === 'index.html' || path === 'noticias/index.html';
  try {
    // A single upstream snapshot keeps the homepage and complete news list
    // on the same editorial revision, instead of caching each HTML separately.
    if (isIndex) {
      const snapshotUrl = new URL('publication.json', ORIGIN);
      snapshotUrl.searchParams.set('v', String(Math.floor(Date.now() / 30000)));
      const snapshot = await fetch(snapshotUrl, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (snapshot.ok) {
        const data = await snapshot.json();
        const indexes = data.indexes;
        if (indexes && ['index.html', 'noticias/index.html'].every(key =>
          typeof indexes[key] === 'string' && indexes[key].startsWith('<!doctype html>'))) {
          for (const key of ['index.html', 'noticias/index.html']) lastGood.set(key, indexes[key]);
          return htmlResponse(request.method === 'HEAD' ? null : indexes[path], 200, false);
        }
        // Compatibility with publications created before the index bundle.
      } else if (snapshot.status !== 404) {
        throw Error('Instantánea editorial no disponible.');
      }
    }
    const url = new URL(path, ORIGIN);
    url.searchParams.set('v', String(Math.floor(Date.now() / 60000)));
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (response.status === 404) {
      // On first activation the publishing branch may not exist yet. Its index
      // distinguishes that setup delay from a deliberately removed article.
      if (path !== 'index.html') {
        const ready = await fetch(new URL('publication.json', ORIGIN), { signal: AbortSignal.timeout(5000) });
        if (ready.ok) { lastGood.delete(path); return htmlResponse(fallback['404.html'], 404, false); }
      }
      throw Error('Contenido editorial aún no disponible.');
    }
    if (!response.ok) throw Error('Fuente editorial no disponible.');
    const html = await response.text();
    if (!html.startsWith('<!doctype html>')) throw Error('Formato editorial no válido.');
    if (lastGood.size >= 100) lastGood.delete(lastGood.keys().next().value);
    lastGood.set(path, html);
    return htmlResponse(request.method === 'HEAD' ? null : html, 200, !isIndex);
  } catch {
    const html = lastGood.get(path) || fallback[path];
    if (html) return htmlResponse(request.method === 'HEAD' ? null : html, 200, false);
    return htmlResponse('<!doctype html><html lang="es"><meta charset="utf-8"><title>Pasión Verde</title><p>No pudimos cargar esta noticia. Intenta de nuevo en unos momentos.</p><a href="/noticias/">Ver noticias</a></html>', 503, false);
  }
}
