const ORIGIN = 'https://raw.githubusercontent.com/pasionverdelm/pasion-verde/main/pasion-verde/public/uploads/';
export default async function media(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const requestUrl = new URL(request.url);
  const file = requestUrl.pathname.startsWith('/uploads/')
    ? decodeURIComponent(requestUrl.pathname.slice('/uploads/'.length))
    : (requestUrl.searchParams.get('file') || '');
  const parts = file.split('/');
  if (!parts.length || parts.some(part => !part || part === '.' || part === '..' || part.includes('\\') || /[\x00-\x1f]/.test(part)) || !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(file)) return new Response(null, { status: 404 });
  try {
    const url = new URL(parts.map(encodeURIComponent).join('/'), ORIGIN);
    url.searchParams.set('v', String(Math.floor(Date.now() / 300000)));
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (response.status === 404) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    if (!response.ok) throw Error('Imagen no disponible.');
    const type = response.headers.get('Content-Type') || '';
    if (!/^image\/(png|jpeg|webp|gif|avif)(;|$)/i.test(type)) throw Error('Formato no válido.');
    return new Response(request.method === 'HEAD' ? null : response.body, { headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=60',
      'Netlify-CDN-Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
      'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
