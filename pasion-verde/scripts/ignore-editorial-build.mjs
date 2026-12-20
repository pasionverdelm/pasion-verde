import { execFileSync } from 'node:child_process';

export function onlyEditorialChanges(files) {
  return files.length > 0 && files.every(file =>
    file.startsWith('pasion-verde/content/noticias/') ||
    file.startsWith('pasion-verde/public/uploads/'));
}

export function shouldSkipBuild(env = process.env) {
  if (env.BRANCH === 'editorial-published') return true;
  if (env.BRANCH && env.BRANCH !== 'main') return false;
  if (!env.CACHED_COMMIT_REF || !env.COMMIT_REF) return false;
  try {
    const changes = execFileSync('git', ['diff', '--name-only', '-z', env.CACHED_COMMIT_REF, env.COMMIT_REF], { encoding: 'utf8' });
    return onlyEditorialChanges(changes.split('\0').filter(Boolean));
  } catch {
    return false;
  }
}

if (process.argv[1]?.endsWith('ignore-editorial-build.mjs')) {
  const skip = shouldSkipBuild();
  console.log(skip ? 'Contenido editorial: no requiere una publicación de Netlify.' : 'Cambios de aplicación: continuar publicación.');
  // Netlify uses 0 to cancel the build and 1 to continue it.
  process.exitCode = skip ? 0 : 1;
}
