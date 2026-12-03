import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {findPython, pythonEnv} from './python-bin.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const python = findPython();
const pyEnv = pythonEnv();

function run(bin, args) {
  console.log('> ' + [bin, ...args].join(' '));
  execFileSync(bin, args, {cwd: root, env: pyEnv, stdio: 'inherit'});
}

// Rebuild derived atlas profiles, tariffs, caps, scorecards, monitor, evidence and Worker bundle.
for (const script of [
  ['atlas/state_tariffs.py'],
  ['atlas/energy_caps.py'],
  ['atlas/build_profiles.py'],
  ['scripts/build-monitor.py'],
  ['scripts/render-intelligence.py'],
  ['scripts/build-evidence-register.py'],
  ['scripts/source_register.py'],
]) {
  run(python, script);
}
run(process.execPath, ['scripts/build-worker.mjs']);
