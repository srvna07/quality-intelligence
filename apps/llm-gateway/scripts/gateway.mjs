#!/usr/bin/env node
// Installs or starts the LiteLLM gateway in a local virtual environment, on Windows, macOS and Linux.
// Usage: node apps/llm-gateway/scripts/gateway.mjs install | start
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const venv = join(root, '.venv');
const bin = (name) => join(venv, isWindows ? 'Scripts' : 'bin', isWindows ? `${name}.exe` : name);

const run = (command, args) => {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: root });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

const findPython = () => {
  for (const candidate of isWindows ? ['py', 'python'] : ['python3', 'python']) {
    const probe = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (probe.status === 0) return candidate;
  }
  console.error('Python 3.10 or newer is required to run the LiteLLM gateway.');
  process.exit(1);
};

/** Reads KEY=value lines from .env without printing any value. */
const loadEnv = () => {
  const file = join(root, '.env');
  if (!existsSync(file)) {
    console.error('apps/llm-gateway/.env is missing. Copy .env.example to .env and add your Gemini key.');
    process.exit(1);
  }
  const env = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match && !line.trimStart().startsWith('#')) {
      env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return env;
};

const command = process.argv[2];
if (command === 'install') {
  if (!existsSync(bin('python'))) run(findPython(), ['-m', 'venv', venv]);
  run(bin('python'), ['-m', 'pip', 'install', '--upgrade', 'pip']);
  run(bin('python'), ['-m', 'pip', 'install', '-r', join(root, 'requirements.txt')]);
  console.log('LiteLLM gateway installed. Start it with: pnpm llm:start');
} else if (command === 'start') {
  if (!existsSync(bin('litellm'))) {
    console.error('The gateway is not installed yet. Run: pnpm llm:install');
    process.exit(1);
  }
  const env = loadEnv();
  for (const key of ['GEMINI_API_KEY', 'LITELLM_MASTER_KEY']) {
    if (!env[key]) console.warn(`Warning: ${key} is empty in apps/llm-gateway/.env.`);
  }
  const port = env.LITELLM_PORT || '4000';
  const child = spawn(
    bin('litellm'),
    ['--config', join(root, 'config.yaml'), '--host', '127.0.0.1', '--port', port],
    { stdio: 'inherit', cwd: root, env: { ...process.env, ...env } },
  );
  const stop = () => child.kill('SIGTERM');
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  child.on('exit', (code) => process.exit(code ?? 0));
} else {
  console.error('Usage: node apps/llm-gateway/scripts/gateway.mjs install | start');
  process.exit(1);
}
