// Shared test helpers: a tiny static file server and a phone-sized browser page.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

function serve() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

async function setup() {
  const { server, url } = await serve();
  const browser = await chromium.launch();
  return {
    url,
    browser,
    // A fresh phone with empty storage. Page errors are collected in page.errors.
    async phone(opts = {}) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: opts.sw ? 'allow' : 'block' });
      const page = await ctx.newPage();
      page.errors = [];
      page.on('pageerror', e => page.errors.push(e.message));
      await page.addInitScript(() => {
        // Headless Chrome has no real share sheet or save dialog; record what the app tries to share.
        window.__shared = [];
        navigator.share = async d => { window.__shared.push(d); };
        navigator.canShare = () => false;
        window.showSaveFilePicker = undefined;
        window.__vibrations = 0;
        navigator.vibrate = () => { window.__vibrations++; return true; };
      });
      await page.goto(url + 'index.html?test' + (opts.hash || ''));
      // New phones open on the welcome screen. Most tests skip it, like someone who has used the app before.
      if (!opts.welcome && await page.locator('[data-act="w-go"]').count()) {
        await page.evaluate(() => { window.__t.S.welcomed = true; });
        await page.click('[data-tab="train"]');
      }
      return page;
    },
    async close() { await browser.close(); server.close(); },
  };
}

// Start a program from the start screen with the given 1RMs.
async function startProgram(page, progId, maxes, extra = {}) {
  if (!(await page.locator('#s-prog').count())) { await page.click('[data-tab="programs"]'); await page.click(`[data-act="use-prog"][data-id="${progId}"]`); }
  await page.selectOption('#s-prog', progId);
  for (const [lift, v] of Object.entries(maxes)) { await page.fill(`[data-dmax="${lift}"]`, String(v)); await page.press(`[data-dmax="${lift}"]`, 'Tab'); }
  for (const [k, v] of Object.entries(extra)) { await page.fill(`[data-d="${k}"]`, String(v)); await page.press(`[data-d="${k}"]`, 'Tab'); }
  await page.click('[data-act="create-cycle"]');
}

const state = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__t.S)));

module.exports = { setup, startProgram, state };
