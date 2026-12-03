import {spawnSync} from 'node:child_process';

let cachedPython = null;

export function findPython() {
  if (cachedPython) return cachedPython;
  const candidates = process.platform === 'win32'
    ? [process.env.PYTHON, 'python', 'python3', 'py']
    : [process.env.PYTHON, 'python3', 'python'];
  for (const bin of candidates.filter(Boolean)) {
    const check = spawnSync(bin, ['--version'], {stdio: 'pipe', encoding: 'utf8'});
    if (!check.error && check.status === 0 && /Python 3\./i.test((check.stdout || '') + (check.stderr || ''))) {
      cachedPython = bin;
      return bin;
    }
  }
  throw new Error('Python 3 is required to build and test PowerLens Nigeria.');
}

export function pythonEnv(extra = {}) {
  return {...process.env, PYTHONUTF8: '1', ...extra};
}
