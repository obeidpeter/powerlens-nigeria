import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findPython, pythonEnv} from './python-bin.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const python = findPython();
const pyEnv = pythonEnv();
const args = new Set(process.argv.slice(2));
const runPython = !args.has('--node-only');
const runNode = !args.has('--python-only');

function step(label, bin, cmdArgs, options = {}) {
  console.log('\n=== ' + label + ' ===');
  execFileSync(bin, cmdArgs, {cwd: root, env: pyEnv, stdio: 'inherit', ...options});
}

if (runPython) {
  step('National data validation', python, ['research/validate-national-data.py']);
  step('Blueprint scenario verification', python, ['blueprint/verify_scenarios.py']);
  step('Atlas test suite', python, ['atlas/test_atlas.py']);
  step('Python unit tests', python, ['-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py']);
  step('Editorial desk tests', python, ['-m', 'unittest', 'test_editorial'], {cwd: path.join(root, 'editorial')});
  step('Site link, markup & metadata checks', python, ['tests/site_checks.py']);
  step('Reading transfer budgets', python, ['scripts/check-reading-budgets.py']);
}

if (runNode) {
  const nodeTests = [
    'models/test-models.mjs',
    ...readdirSync(path.join(root, 'tests'))
      .filter(name => name.endsWith('.test.mjs'))
      .sort()
      .map(name => path.join('tests', name))
  ];
  step('Node.js test suite (' + nodeTests.length + ' files)', process.execPath, ['--test', ...nodeTests]);
}

console.log('\nAll selected PowerLens verification suites passed.');
