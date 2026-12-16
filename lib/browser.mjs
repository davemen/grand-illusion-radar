import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
let browser = null, ctx = null;
const primed = new Set();

// Sign-ins (Facebook) and solved CAPTCHAs (Alibaba) live here, made by `npm run login`.
// data/ is gitignored, so the profile never leaves this Mac.
export const PROFILE_DIR = fileURLToPath(new URL('../data/chrome-profile/', import.meta.url));
const LAUNCH = {
  // RADAR_BROWSER_CHANNEL='' uses Playwright's own Chromium (Linux hosts have no Chrome).
  channel: process.env.RADAR_BROWSER_CHANNEL === undefined ? 'chrome' : (process.env.RADAR_BROWSER_CHANNEL || undefined),
  args: ['--disable-blink-features=AutomationControlled', '--no-sandbox', '--disable-dev-shm-usage'],
};
const CONTEXT = {
  userAgent: UA, viewport: { width: 1512, height: 950 }, locale: 'en-US',
  timezoneId: 'America/Chicago',
  extraHTTPHeaders: { 'accept-language': 'en-US,en;q=0.9' },
};
export const launchProfile = (headless = true) =>
  chromium.launchPersistentContext(PROFILE_DIR, { ...LAUNCH, ...CONTEXT, headless });

// A Playwright upgrade (or a fresh scan host) leaves no matching browser on disk, and every
// browser source then errors on each run. Download it once and retry instead. No --with-deps:
// that needs sudo; a host missing system libraries still fails, loudly, in the health notes.
let installTried = false;
async function launchOrInstall(fn) {
  try { return await fn(); } catch (e) {
    if (installTried || !/Executable doesn't exist/.test(e.message)) throw e;
    installTried = true;
    const cli = createRequire(import.meta.url).resolve('playwright/package.json').replace(/package\.json$/, 'cli.js');
    console.error('[browser] Playwright browser missing, installing chromium…');
    const r = spawnSync(process.execPath, [cli, 'install', 'chromium'], { stdio: 'inherit', timeout: 600e3 });
    if (r.status !== 0) throw e;
    return await fn();
  }
}

export async function getContext() {
  if (ctx) return ctx;
  await launchOrInstall(async () => (await chromium.launch({ ...LAUNCH, headless: true })).close());
  // The profile is single-process: if another scan or `npm run login` holds it,
  // fall back to a throwaway context rather than failing the scan.
  if (existsSync(PROFILE_DIR)) {
    try { ctx = await launchProfile(); browser = null; } catch { ctx = null; }
  }
  if (!ctx) {
    browser = await chromium.launch({ ...LAUNCH, headless: true });
    ctx = await browser.newContext(CONTEXT);
  }
  // Hide the automation tell that trips Akamai/PerimeterX.
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
  });
  ctx.setDefaultNavigationTimeout(45000);
  return ctx;
}

/** eBay 403s any first request straight to /sch/. Touch the homepage to earn cookies. */
export async function prime(host, url) {
  if (primed.has(host)) return;
  const c = await getContext();
  const p = await c.newPage();
  try { await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2200); primed.add(host); }
  catch { /* priming is best-effort */ }
  finally { await p.close(); }
}

export async function withPage(fn) {
  const c = await getContext();
  const p = await c.newPage();
  // Block heavy assets we never read — roughly halves scan time.
  await p.route('**/*', r => ['font', 'media', 'stylesheet'].includes(r.request().resourceType())
    ? r.abort() : r.continue());
  try { return await fn(p); } finally { await p.close(); }
}

export async function closeBrowser() {
  try { await (browser || ctx)?.close(); } catch {}
  browser = null; ctx = null; primed.clear();
}

export const money = t => {
  if (!t) return null;
  const m = String(t).replace(/,/g, '').match(/\$\s?([\d]+(?:\.\d{2})?)/);
  return m ? parseFloat(m[1]) : null;
};
