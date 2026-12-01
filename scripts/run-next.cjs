'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const nextBin = require.resolve('next/dist/bin/next');
const env = { ...process.env };

if (process.platform === 'win32') {
  const fixPath = path.resolve(__dirname, 'exfat-readlink-fix.cjs');
  const requireFlag = `--require ${fixPath.includes(' ') ? `"${fixPath}"` : fixPath}`;
  env.NODE_OPTIONS = env.NODE_OPTIONS ? `${env.NODE_OPTIONS} ${requireFlag}` : requireFlag;
}

const result = spawnSync(process.execPath, [nextBin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env,
});

process.exit(result.status ?? 1);
