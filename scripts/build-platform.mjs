import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const [platform, outDir, ...extraViteArgs] = process.argv.slice(2);

if (!platform || !outDir) {
  console.error(
    'Usage: node scripts/build-platform.mjs <platform> <outDir> [...viteArgs]'
  );
  process.exit(1);
}

const require = createRequire(import.meta.url);

function resolveBin(pkgName, binName) {
  const pkgJsonPath = require.resolve(`${pkgName}/package.json`);
  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  const relBin =
    typeof pkgJson.bin === 'string' ? pkgJson.bin : pkgJson.bin?.[binName];
  if (!relBin) {
    throw new Error(`Could not resolve "${binName}" binary from ${pkgName}`);
  }
  return path.resolve(path.dirname(pkgJsonPath), relBin);
}

function runNodeBin(pkgName, binName, args, env) {
  const binPath = resolveBin(pkgName, binName);
  const result = spawnSync(process.execPath, [binPath, ...args], {
    stdio: 'inherit',
    env,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    if (result.signal) {
      process.kill(process.pid, result.signal);
    }
    process.exit(result.status ?? 1);
  }
}

const env = { ...process.env, VITE_PLATFORM: platform };

runNodeBin('typescript', 'tsc', ['--noEmit'], env);
runNodeBin('vite', 'vite', ['build', '--outDir', outDir, ...extraViteArgs], env);
