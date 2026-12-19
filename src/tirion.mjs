import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

/**
 * Consults the Tirion agent via a headless spawned process.
 *
 * @param {string} prompt - The prompt to send to Tirion.
 * @param {string} dir - The isolated working directory.
 * @returns {Promise<{status: string, text?: string, session?: string, micros?: number, reason?: string}>}
 */
export async function consult(prompt, dir) {
  const tirionHome = resolve(dir, '.tirion');
  mkdirSync(tirionHome, { recursive: true });

  // Config setup
  const config = `[provider_profiles.google.authentication]
primary = { source = "environment", name = "GEMINI_API_KEY" }
[limits]
session_cost_cap_usd=0.5`;
  mkdirSync(resolve(tirionHome, 'config'), { recursive: true });
  writeFileSync(resolve(tirionHome, 'config/user-settings.toml'), config, { mode: 0o600 });

  // Key selection
  const keys = [
    'GEMINI_API_KEY',
    'GEMINI_API_KEY1',
    'GEMINI_API_KEY2',
    'GEMINI_API_KEY3',
    'GEMINI_API_KEY4',
    'GEMINI_API_KEY5',
    'GEMINI_API_KEY6',
  ];
  const envKey = process.env.GHOST_KEY ? `GEMINI_API_KEY${process.env.GHOST_KEY}` : null;
  const selectedKey = envKey && process.env[envKey] ? envKey : keys.find((k) => process.env[k]);

  if (!selectedKey || (envKey && envKey !== selectedKey)) {
    return { status: 'held', reason: 'No API key found' };
  }

  const env = {
    PATH: '/usr/bin:/bin',
    HOME: process.env.HOME,
    LANG: process.env.LANG,
    HTTPS_PROXY: process.env.HTTPS_PROXY,
    HTTP_PROXY: process.env.HTTP_PROXY,
    NO_PROXY: process.env.NO_PROXY,
    https_proxy: process.env.https_proxy,
    http_proxy: process.env.http_proxy,
    no_proxy: process.env.no_proxy,
    SSL_CERT_FILE: process.env.SSL_CERT_FILE,
    NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS,
    GEMINI_API_KEY: process.env[selectedKey],
    TIRION_HOME: tirionHome,
  };

  const args = [
    '--build-provider-profile',
    'google',
    '--build-base-model',
    'gemini-3.1-flash-lite',
    '--max-model-requests',
    '1',
    '--no-subagents',
    '--access',
    'manual',
    '--prompt-permission-mode',
    'fail-on-ask',
    '--format',
    'jsonl',
    '--max-output-tokens',
    '4500',
    '--prompt',
    '-',
  ];

  return new Promise((resolvePromise) => {
    const child = spawn(resolve(homedir(), '.local/bin/tirion'), args, {
      cwd: dir,
      env,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let output = '';
    child.stdin.on('error', () => {});
    const timeout = setTimeout(() => {
      if (child.pid && child.exitCode === null) {
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          /* already exited */
        }
      }
      resolvePromise({ status: 'held', reason: 'Timeout' });
    }, 120000);

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (data) => {
      if (output.length < 1_000_000) output += data;
    });
    let diagnostics = '';
    child.stderr.on('data', (data) => {
      if (diagnostics.length < 8192) diagnostics += data;
    });

    child.on('error', () => {
      clearTimeout(timeout);
      resolvePromise({ status: 'held', reason: 'Process error' });
    });

    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        const log = diagnostics + output;
        let reason = 'Tirion exited before returning an answer';
        if (/rate.limit|quota|resource_exhausted/i.test(log)) reason = 'Model quota or rate limit';
        else if (/high demand|capacity|server5xx/i.test(log)) reason = 'Provider unavailable';
        else if (/step_limit|tool_call_started/.test(log)) reason = 'Unexpected tool request';
        else if (/key expired|key not valid/i.test(log)) reason = 'Invalid key';
        resolvePromise({ status: 'held', reason });
        return;
      }

      try {
        const lines = output.trim().split('\n');
        let text = '';
        let session = '';
        let micros = 0;
        let completed = false;

        for (const line of lines) {
          const obj = JSON.parse(line);
          if (obj.type === 'stream_header') session = obj.data.session_id;
          if (obj.type === 'text_delta') text += obj.data;
          if (obj.type === 'completed') micros = obj.data.cost.estimated_usd_micros;
          if (obj.type === 'run_outcome' && obj.data.outcome.status === 'completed') completed = true;
        }

        if (completed && session && text.trim()) {
          resolvePromise({ status: 'completed', text, session, micros });
        } else {
          resolvePromise({ status: 'held', reason: 'Incomplete' });
        }
      } catch {
        resolvePromise({ status: 'held', reason: 'Parse error' });
      }
    });

    try {
      child.stdin.write('Answer from supplied data only, absolutely no tools or files. ' + prompt);
      child.stdin.end();
    } catch {
      clearTimeout(timeout);
      resolvePromise({ status: 'held', reason: 'EPIPE' });
    }
  });
}
