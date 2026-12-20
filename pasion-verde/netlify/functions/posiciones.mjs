const SOURCE_URL = 'https://api.lmp.mx/3.0.0/standing';
const TABLE_KEYS = ['general', 'first', 'second', 'points'];

export default async function standings() {
  try {
    const response = await fetch(SOURCE_URL, {
      signal: AbortSignal.timeout(12000),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('LMP unavailable');
    const payload = await response.json();
    const tables = {};

    for (const key of TABLE_KEYS) {
      const rows = payload.response?.[key];
      if (!Array.isArray(rows)) throw new Error('Unexpected LMP format');
      tables[key] = rows.map((row, index) => {
        if (!row.name || typeof row.id !== 'string') {
          throw new Error('Unexpected team format');
        }
        return {
          position: index + 1,
          id: row.id,
          name: String(row.name),
          wins: row.wins ?? '—',
          losses: row.losses ?? '—',
          percentage: String(row.percent ?? '—'),
          gamesBehind: String(row.gb ?? '—'),
          streak: String(row.strk ?? '—'),
          firstPoints: String(row.first ?? '—'),
          secondPoints: String(row.second ?? '—'),
          totalPoints: String(row.total ?? '—'),
        };
      });
    }

    return Response.json({ tables, checkedAt: new Date().toISOString() }, {
      headers: {
        'Cache-Control': 'public, max-age=15',
        'Netlify-CDN-Cache-Control': 'public, s-maxage=30',
      },
    });
  } catch {
    return Response.json({ error: 'No se pudo consultar la tabla de la LMP.' }, {
      status: 502,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
