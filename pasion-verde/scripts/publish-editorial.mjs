import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const output = path.resolve('editorial-output');
if (!fs.existsSync(path.join(output, 'index.html'))) throw Error('Falta el contenido editorial generado.');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-editorial-'));
const env = { ...process.env, GIT_INDEX_FILE: path.join(temp, 'index'), GIT_WORK_TREE: output };
function git(args, options = {}) {
  return execFileSync('git', ['-C', repo, ...args], { env, encoding: 'utf8', ...options }).trim();
}
try {
  const remote = git(['ls-remote', '--heads', 'origin', 'refs/heads/editorial-published']);
  let parent = '';
  if (remote) {
    parent = remote.split(/\s+/)[0];
    git(['fetch', '--no-tags', 'origin', parent]);
  }
  git(['read-tree', '--empty']);
  git(['add', '--all', '--', '.']);
  const tree = git(['write-tree']);
  if (parent && git(['rev-parse', `${parent}^{tree}`]) === tree) {
    console.log('El contenido publicado ya está actualizado.');
  } else {
    const args = ['-c', 'user.name=Pasión Verde editorial', '-c', 'user.email=editorial@users.noreply.github.com', 'commit-tree', tree];
    if (parent) args.push('-p', parent);
    const commit = git(args, { input: 'Actualiza noticias públicas [skip netlify]\n' });
    git(['push', 'origin', `${commit}:refs/heads/editorial-published`]);
    console.log('Noticias públicas actualizadas sin una publicación de Netlify.');
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
