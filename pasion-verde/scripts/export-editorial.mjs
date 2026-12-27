import fs from 'node:fs';
import path from 'node:path';

const output = 'editorial-output';
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
const fallback = {};
function copy(file) {
  const key = file.replaceAll(path.sep, '/');
  const html = fs.readFileSync(path.join('dist', file), 'utf8');
  fallback[key] = html;
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
}
function walk(folder) {
  for (const item of fs.readdirSync(path.join('dist', folder), { withFileTypes: true })) {
    const file = path.join(folder, item.name);
    if (item.isDirectory()) walk(file);
    else if (item.name === 'index.html') copy(file);
  }
}
copy('index.html');
copy('404.html');
walk('noticias');
fs.writeFileSync(path.join(output, 'publication.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  pages: Object.keys(fallback),
  // Both news indexes belong to one atomic editorial snapshot.
  indexes: { 'index.html': fallback['index.html'], 'noticias/index.html': fallback['noticias/index.html'] },
}));
fs.writeFileSync('netlify/editorial-fallback.json', JSON.stringify(fallback));
console.log(`Contenido editorial preparado: ${Object.keys(fallback).length} páginas.`);
