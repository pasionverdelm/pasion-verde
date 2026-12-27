import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import editorial, { editorialPath } from '../netlify/functions/editorial.mjs';
import media from '../netlify/functions/editorial-media.mjs';
import { onlyEditorialChanges, shouldSkipBuild } from '../scripts/ignore-editorial-build.mjs';

const originalFetch = globalThis.fetch;
const request = path => new Request('https://pasion-verde.netlify.app/.netlify/functions/editorial?path=' + encodeURIComponent(path));
const livePage = '<!doctype html><html lang="es"><title>Noticia nueva</title><h1>Noticia nueva</h1></html>';

test('Solo se omiten publicaciones de contenido, nunca cambios de código o configuración', () => {
  assert(onlyEditorialChanges(['pasion-verde/content/noticias/nueva.json', 'pasion-verde/public/uploads/nueva.webp']));
  for (const file of ['pasion-verde/build.mjs', 'pasion-verde/public/style.css', 'pasion-verde/netlify.toml', 'pasion-verde/content/ajustes.json']) assert(!onlyEditorialChanges([file]));
  assert(!onlyEditorialChanges([]));
  assert(shouldSkipBuild({ BRANCH: 'editorial-published' }));
  assert(!shouldSkipBuild({ BRANCH: 'main' }));
});

test('Las rutas editoriales conservan enlaces y rechazan rutas fuera de Noticias', () => {
  assert.equal(editorialPath('/'), 'index.html');
  assert.equal(editorialPath('noticias/'), 'noticias/index.html');
  assert.equal(editorialPath('noticias/nota-nueva/'), 'noticias/nota-nueva/index.html');
  assert.equal(editorialPath('noticias/nota-nueva/index.html'), 'noticias/nota-nueva/index.html');
  for (const p of ['admin/index.html', 'noticias/../index.html', 'noticias/nota/otro', 'noticias/nota/extra/index.html']) assert.equal(editorialPath(p), null);
});

test('Una noticia nueva llega desde GitHub sin existir en la publicación de Netlify', async () => {
  globalThis.fetch = async url => {
    assert(String(url).includes('/editorial-published/noticias/nota-nueva/index.html'));
    return new Response(livePage);
  };
  const result = await editorial(request('noticias/nota-nueva/'));
  assert.equal(result.status, 200);
  assert.equal(await result.text(), livePage);
  assert.equal(result.headers.get('Netlify-CDN-Cache-Control'), 'public, s-maxage=60');
  globalThis.fetch = originalFetch;
});

test('Una nota retirada devuelve 404 aunque existiera en la versión estática', async () => {
  globalThis.fetch = async url => String(url).endsWith('publication.json') ? Response.json({ pages: [] }) : new Response(null, { status: 404 });
  const result = await editorial(request('noticias/2026-12-20-caneros-74-jonrones/'));
  assert.equal(result.status, 404);
  globalThis.fetch = originalFetch;
});

test('Ante una interrupción se conserva el Inicio de respaldo, sin cachear el error', async () => {
  globalThis.fetch = async () => { throw Error('offline'); };
  const result = await editorial(request('index.html'));
  assert.equal(result.status, 200);
  assert((await result.text()).startsWith('<!doctype html>'));
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
  assert.equal((await editorial(request('noticias/desconocida/'))).status, 503);
  globalThis.fetch = originalFetch;
});

test('Las fotos nuevas y reemplazadas se sirven desde el repositorio sin desplegar', async () => {
  globalThis.fetch = async url => {
    assert(String(url).includes('/main/pasion-verde/public/uploads/foto-nueva.webp'));
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'image/webp' } });
  };
  const result = await media(new Request('https://pasion-verde.netlify.app/.netlify/functions/editorial-media?file=foto-nueva.webp'));
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('Content-Type'), 'image/webp');
  assert.deepEqual([...new Uint8Array(await result.arrayBuffer())], [1, 2, 3]);
  for (const name of ['../config.json', 'photo.html', 'a/../../photo.png']) assert.equal((await media(new Request('https://pasion-verde.netlify.app/.netlify/functions/editorial-media?file=' + encodeURIComponent(name)))).status, 404);
  globalThis.fetch = originalFetch;
});

test('El exportador incluye solo noticias públicas y conserva foto, título y últimas tres', () => {
  const output = 'editorial-output';
  const home = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
  const titles = [...home.matchAll(/<article class="card"[\s\S]*?<h3>(.*?)<\/h3>/g)].map(m => m[1]);
  const posts = fs.readdirSync('content/noticias').filter(f => f.endsWith('.json')).map(file => ({...JSON.parse(fs.readFileSync('content/noticias/' + file, 'utf8')), slug: file.slice(0, -5)})).filter(p => p.published === true).sort((a,b) => new Date(b.date) - new Date(a.date));
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  assert.deepEqual(titles, posts.slice(0,3).map(post => escape(post.title)));
  for (const post of posts) {
    const article = fs.readFileSync(path.join(output, 'noticias', post.slug, 'index.html'), 'utf8');
    assert(article.includes('og:title'));
    if (post.image) { assert(article.includes('og:image')); assert(article.includes(escape(post.image))); }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(output, 'publication.json'), 'utf8'));
  assert.equal(manifest.indexes['index.html'], home);
  assert.equal(manifest.indexes['noticias/index.html'], fs.readFileSync(path.join(output, 'noticias/index.html'), 'utf8'));
  assert(!fs.existsSync(path.join(output, 'admin')));
});

test('El publicador crea una rama editorial aislada y retira páginas eliminadas', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-publish-test-'));
  const bare = path.join(temp, 'remote.git');
  const repo = path.join(temp, 'repo');
  const project = path.join(repo, 'pasion-verde');
  const publish = path.resolve('scripts/publish-editorial.mjs');
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  try {
    git('init', '--bare', bare);
    git('init', '-b', 'main', repo);
    git('-C', repo, 'config', 'user.email', 'test@example.invalid');
    git('-C', repo, 'config', 'user.name', 'Test');
    git('-C', repo, 'remote', 'add', 'origin', bare);
    fs.mkdirSync(path.join(project, 'editorial-output'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'README.md'), 'Source stays on main');
    git('-C', repo, 'add', 'README.md');git('-C', repo, 'commit', '-m', 'Source');
    git('-C', repo, 'push', 'origin', 'main');
    const head = git('-C', repo, 'rev-parse', 'HEAD');
    const output = path.join(project, 'editorial-output');
    fs.writeFileSync(path.join(output, 'index.html'), livePage);
    fs.writeFileSync(path.join(output, 'retirar.html'), 'old');
    execFileSync('node', [publish], { cwd: project, stdio: 'pipe' });
    const tree = git('--git-dir=' + bare, 'ls-tree', '-r', '--name-only', 'editorial-published');
    assert.equal(tree, 'index.html\nretirar.html');
    fs.rmSync(path.join(output, 'retirar.html'));
    execFileSync('node', [publish], { cwd: project, stdio: 'pipe' });
    assert.equal(git('--git-dir=' + bare, 'ls-tree', '-r', '--name-only', 'editorial-published'), 'index.html');
    assert.equal(git('-C', repo, 'rev-parse', 'HEAD'), head);
    assert.equal(git('-C', repo, 'status', '--porcelain', '--untracked-files=no'), '');
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});


test('Las rutas públicas de Netlify se resuelven sin depender de parámetros de reescritura', async () => {
  const fetched = [];
  const home = '<!doctype html><p>Inicio actualizado</p>';
  const news = '<!doctype html><p>Noticias actualizadas</p>';
  globalThis.fetch = async url => {
    fetched.push(String(url));
    return url.pathname.endsWith('/publication.json')
      ? Response.json({ indexes: { 'index.html': home, 'noticias/index.html': news } })
      : new Response(livePage);
  };
  for (const [route, expected] of [['/noticias/', news], ['/noticias/nueva-noticia/', livePage], ['/', home]]) {
    const result = await editorial(new Request('https://pasion-verde.netlify.app' + route));
    assert.equal(result.status, 200);
    assert.equal(await result.text(), expected);
    if (route === '/' || route === '/noticias/') {
      assert.equal(result.headers.get('Cache-Control'), 'no-store');
      assert.equal(result.headers.get('Netlify-CDN-Cache-Control'), 'no-store');
    }
  }
  assert(fetched[0].includes('/editorial-published/publication.json'));
  assert(fetched[1].includes('/editorial-published/noticias/nueva-noticia/index.html'));
  assert(fetched[2].includes('/editorial-published/publication.json'));
  globalThis.fetch = originalFetch;
});

test('La ruta pública de una foto funciona sin el parámetro file de la reescritura', async () => {
  globalThis.fetch = async url => {
    assert(String(url).includes('/public/uploads/foto-nueva.webp'));
    return new Response(new Uint8Array([1]), { headers: { 'Content-Type': 'image/webp' } });
  };
  const result = await media(new Request('https://pasion-verde.netlify.app/uploads/foto-nueva.webp'));
  assert.equal(result.status, 200);
  globalThis.fetch = originalFetch;
});
