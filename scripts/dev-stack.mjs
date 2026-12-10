/**
 * Start Laravel API (:8010) + Vite admin together.
 * Vite proxies /api → 127.0.0.1:8010 — without API, every call is 502.
 *
 * Usage: npm run dev:stack
 * Optional: npm run dev:stack -- --port=3011
 */
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createConnection } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = path.join(root, 'apps', 'api');
const isWin = process.platform === 'win32';

const portArg = process.argv.find((a) => a.startsWith('--port='));
const vitePort = portArg ? portArg.split('=')[1] : process.env.VITE_PORT || '3010';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Prefer PHP >= 8.2 (Laravel 11). Avoid XAMPP 8.0 that may be first on PATH. */
function resolvePhpBin() {
  const envPhp = process.env.PHP_BIN || process.env.PHP_PATH;
  const candidates = [
    envPhp,
    isWin ? 'C:\\php82\\php.exe' : null,
    isWin ? 'C:\\php83\\php.exe' : null,
    isWin ? 'C:\\php84\\php.exe' : null,
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      if (fs.existsSync(bin)) {
        const out = execFileSync(bin, ['-r', 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;'], {
          encoding: 'utf8',
          timeout: 5000,
        }).trim();
        const [maj, min] = out.split('.').map(Number);
        if (maj > 8 || (maj === 8 && min >= 2)) return bin;
      }
    } catch {
      /* try next */
    }
  }

  // Fallback: `php` on PATH — verify version (no shell; avoids Windows quote mangling)
  try {
    const out = spawnSync('php', ['-r', 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;'], {
      encoding: 'utf8',
      timeout: 5000,
      shell: false,
    });
    const ver = String(out.stdout || '').trim();
    const [maj, min] = ver.split('.').map(Number);
    if (maj > 8 || (maj === 8 && min >= 2)) return 'php';
    if (ver) {
      console.error(
        `[dev-stack] PATH php is ${ver} — need >= 8.2. Using C:\\php82\\php.exe if present.`,
      );
    }
  } catch {
    /* ignore */
  }
  return isWin && fs.existsSync('C:\\php82\\php.exe') ? 'C:\\php82\\php.exe' : 'php';
}

function canConnect(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port });
    const done = (ok) => {
      try {
        socket.destroy();
      } catch {
        /* ignore */
      }
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.on('connect', () => done(true));
    socket.on('timeout', () => done(false));
    socket.on('error', () => done(false));
  });
}

function spawnProc(command, args, cwd, name) {
  // Windows: shell:true + args array triggers DEP0190 and can delay/break PHP start.
  // Prefer shell:false; fall back to one quoted command string only when needed.
  const useShell = false;
  const child = spawn(command, args, {
    cwd,
    stdio: 'inherit',
    shell: useShell,
    env: process.env,
    windowsHide: true,
  });
  child.on('error', (err) => {
    console.error(`[${name}] spawn failed:`, err?.message || err);
  });
  child.on('exit', (code, signal) => {
    if (signal) {
      console.error(`[${name}] killed (${signal})`);
      process.exit(1);
    }
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
      process.exit(code);
    }
  });
  return child;
}

async function main() {
  const apiUp = await canConnect('127.0.0.1', 8010);
  let apiChild = null;
  if (apiUp) {
    console.log('[dev-stack] Laravel API already listening on :8010');
  } else {
    const phpBin = resolvePhpBin();
    console.log(`[dev-stack] Starting Laravel API on :8010 (php=${phpBin}) …`);
    // Windows PHP CLI defaults can kill artisan serve after max_execution_time (120s)
    apiChild = spawnProc(
      phpBin,
      ['-d', 'max_execution_time=0', 'artisan', 'serve', '--host=127.0.0.1', '--port=8010'],
      apiDir,
      'api',
    );
    // Windows cold boot can exceed 20s — wait up to ~60s
    let ready = false;
    for (let i = 0; i < 120; i++) {
      await sleep(500);
      if (await canConnect('127.0.0.1', 8010)) {
        ready = true;
        break;
      }
    }
    if (!ready) {
      console.error(
        '[dev-stack] API did not open :8010. Run: npm run api:serve',
      );
      try {
        apiChild?.kill();
      } catch {
        /* ignore */
      }
      process.exit(1);
    }
    console.log('[dev-stack] API ready on http://127.0.0.1:8010');
  }

  console.log(`[dev-stack] Starting Vite on :${vitePort} …`);
  // Direct node → vite binary (avoids npx + shell quirks on Windows)
  const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const viteChild = spawnProc(
    process.execPath,
    [viteBin, `--port=${vitePort}`, '--host=0.0.0.0'],
    root,
    'vite',
  );

  const shutdown = () => {
    try {
      viteChild?.kill();
    } catch {
      /* ignore */
    }
    try {
      apiChild?.kill();
    } catch {
      /* ignore */
    }
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
