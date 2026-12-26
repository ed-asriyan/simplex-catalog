// The whole catalog, run locally, as the tests find it: the database and the
// functions on a local Supabase (started by the Supabase CLI, from src/apps/supabase/, with
// the database's migrations and seed), and e2e/docker-compose.yml beside it — the servers the tests add,
// the bots' SimpleX CLI, the website and the browser. It is brought up once per
// run by global-setup.ts, from an empty database, left running afterwards for
// a look at its logs, and replaced at the start of the next run.
//
// The local Supabase is the one `npx supabase start` in src/apps/supabase/ gives a
// developer: a run replaces its data.
//
// Environment:
// - `E2E_SKIP_BUILD=1` uses the images already built instead of building them;
// - `E2E_COMPOSE_FILES` adds compose files of this machine's own, separated by
//   `:` (a machine whose kernel has no IPv6 needs one for the SMP server);
// - `E2E_DEBUG=1` prints every event the bots' CLI hands the tests.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { forgetFixtures } from './fixture';

export const ROOT = path.resolve(__dirname, '..', '..');
const E2E = path.join(ROOT, 'e2e');
const SUPABASE = path.join(ROOT, 'src', 'apps', 'supabase');
/** The website, as the browser opens it. */
export const WEBSITE = 'http://127.0.0.1:18081';
/** The bots' SimpleX CLI. */
export const BOTS_WS = 'ws://127.0.0.1:15226';
/** The browser of the tests, in Docker (`browser` in e2e/docker-compose.yml). */
export const BROWSER = 'ws://127.0.0.1:13000/';
/** The Supabase project of src/apps/supabase/supabase/config.toml. */
export const SUPABASE_PROJECT = 'simplex-catalog';
const STATE_FILE = path.join(os.tmpdir(), 'simplex-catalog-e2e.json');
/** The hosts of the stack's servers the tests have taken (harness/hosts.ts); a new stack has none taken. */
export const TAKEN_FILE = path.join(os.tmpdir(), 'simplex-catalog-e2e-taken.json');

// The browser's image is the Playwright the tests run, so the two always agree.
const PLAYWRIGHT = { E2E_PLAYWRIGHT_VERSION: require('@playwright/test/package.json').version as string };

/**
 * The SimpleX addresses the stack's servers that give one tell for complaints (`smp-complaints*` in
 * e2e/docker-compose.yml): SimpleX contact links, the only kind a server takes there, as a server sends them.
 */
export const COMPLAINTS = {
  /** A short link of the stack's SMP server, as `https://`: `smp-complaints` and `smp-complaints-leaving`. */
  https: 'https://smp.e2e.test/a#FMkgMDZcasZBcmQ79S3zQYnxUn5gFTrx0paOW3fidnQ',
  /** The same kind of link, as `simplex:`: `smp-complaints-simplex`. */
  simplex: 'simplex:/a#8hAkviMS4lm4hn6oD9xcIM6SsSXtksZYwzGE0U75Bng?h=smp.e2e.test',
};
const COMPLAINTS_ENV = { E2E_COMPLAINTS_HTTPS: COMPLAINTS.https, E2E_COMPLAINTS_SIMPLEX: COMPLAINTS.simplex };

/**
 * The SMP servers that send their information, by their services in e2e/docker-compose.yml: all but `smp-no-complaints`
 * give an address for complaints.
 */
export type InformingServer = 'smp-complaints' | 'smp-complaints-simplex' | 'smp-complaints-leaving' | 'smp-no-complaints';
const INFORMING_SERVERS: InformingServer[] = ['smp-complaints', 'smp-complaints-simplex', 'smp-complaints-leaving', 'smp-no-complaints'];

/** What the stack is once started, for the tests. */
export interface State {
  /** The local Supabase as the browser and the tests reach it. */
  supabaseUrl: string;
  /** Its public key, the website's, and its service key, the validators'. */
  publicKey: string;
  serviceKey: string;
  /** The SMP and XFTP servers of the stack, as their addresses read. */
  smpServer: string;
  xftpServer: string;
  /** The addresses of the SMP servers that give an address for complaints, as they read. */
  informingServers: Record<InformingServer, string>;
  /** The address of the stack's chat relay. */
  relay: string;
}

function files(): string[] {
  const extra = (process.env.E2E_COMPOSE_FILES || '').split(':').filter(Boolean);
  return [path.join(E2E, 'docker-compose.yml'), ...extra].flatMap((f) => ['-f', f]);
}

function run(cmd: string, args: string[], cwd: string, env: Record<string, string> = {}): string {
  return execFileSync(cmd, args, {
    cwd,
    env: { ...process.env, ...PLAYWRIGHT, ...env },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function compose(args: string[], env: Record<string, string> = {}): string {
  return run('docker', ['compose', ...files(), ...args], ROOT, env);
}

function supabase(args: string[]): string {
  return run(path.join(E2E, 'node_modules', '.bin', 'supabase'), args, SUPABASE);
}

function waitForLog(service: string, pattern: RegExp): string {
  const deadline = Date.now() + 120_000;
  for (;;) {
    const found = compose(['logs', '--no-log-prefix', service]).match(pattern);
    if (found) return found[1];
    if (Date.now() > deadline) throw new Error(`${service} did not log ${pattern} in time`);
    execFileSync('sleep', ['1']);
  }
}

/** The services of the local Supabase the catalog does not use. */
const UNUSED = ['studio', 'imgproxy', 'mailpit', 'logflare', 'vector', 'supavisor', 'postgres-meta'];

/** Starts the stack from an empty database; returns what the tests need of it. */
export function start(): State {
  fs.rmSync(TAKEN_FILE, { force: true });
  forgetFixtures();
  compose(['down', '-v', '--remove-orphans']);
  supabase(['stop', '--no-backup']);
  supabase(['start', '-x', UNUSED.join(',')]);
  const status = JSON.parse(supabase(['status', '-o', 'json']));
  compose(['up', '-d', 'smp-server', 'xftp-server', ...INFORMING_SERVERS], COMPLAINTS_ENV);
  const smpServer = waitForLog('smp-server', /Server address: (smp:\/\/\S+)/);
  const xftpServer = waitForLog('xftp-server', /Server address: (xftp:\/\/\S+)/);
  const informingServers = Object.fromEntries(
    INFORMING_SERVERS.map((service) => [service, waitForLog(service, /Server address: (smp:\/\/\S+)/)]),
  ) as Record<InformingServer, string>;
  const env = { ...COMPLAINTS_ENV, E2E_SMP_SERVER: smpServer, E2E_SUPABASE_URL: status.API_URL, E2E_SUPABASE_KEY: status.ANON_KEY };
  if (!process.env.E2E_SKIP_BUILD) compose(['build'], env);
  compose(['up', '-d', '--no-build'], env);
  waitForLog('browser', /(Listening on) /);
  // Once started, the relay asks on its terminal whether to make its address
  // (the question has no line end, so the log shows it only with the answer).
  waitForLog('relay', /(Current user: relay)/);
  compose(['exec', '-T', 'relay', 'sh', '-c', 'echo y > /commands']);
  const relay = waitForLog('relay', /Chat relay address is created:\s+(https:\/\/\S+)/);
  const state: State = {
    supabaseUrl: status.API_URL,
    publicKey: status.ANON_KEY,
    serviceKey: status.SERVICE_ROLE_KEY,
    smpServer,
    xftpServer,
    informingServers,
    relay,
  };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  return state;
}

/**
 * The stack's relay deletes its address, as its owner does when it takes the relay
 * down for good: whoever checks the relay from now on finds nobody at it. (A relay
 * whose process is stopped is not found gone: its address is kept by the SMP server.)
 */
export function deleteRelayAddress() {
  compose(['exec', '-T', 'relay', 'sh', '-c', 'echo /da > /commands']);
  waitForLog('relay', /(Your chat address is deleted)/);
}

/**
 * The stack's SMP server `service` stops answering, as when its owner takes it down: whoever checks a server on it
 * from now on finds it offline. It is paused, not stopped: a stopped container's names no longer resolve, and a
 * server whose host resolves to no country is left without a check. Only `smp-complaints-leaving` is stopped by the tests: the others stay up for the run.
 */
export function serverGoesOffline(service: 'smp-complaints-leaving') {
  compose(['pause', service], COMPLAINTS_ENV);
}

/** The stack started by this run. */
export function stack(): State {
  return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
}
