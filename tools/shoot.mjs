import fs from 'fs';
import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';

const args = process.argv.slice(2);
const get = (k, d) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : d;
};
const url = get('url', 'http://localhost:3000/?shot=1');
const out = get('out', 'shots/shot.png');
const fast = args.includes('--fast');
const w = parseInt(get('w', fast ? '480' : '735'), 10);
const h = parseInt(get('h', fast ? '320' : '490'), 10);
const dpr = parseFloat(get('dpr', fast ? '1' : '2'));
const waitMs = parseInt(get('wait', '250'), 10);

const browser = await launchBrowser(SWIFTSHADER_ARGS);
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') console.log('PAGE ERR:', m.text()); });
page.on('pageerror', e => console.log('PAGE EXC:', e.message));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
await page.waitForTimeout(waitMs);
fs.mkdirSync(out.split('/').slice(0, -1).join('/') || '.', { recursive: true });
await page.screenshot({ path: out });
console.log('shot:', out, fs.statSync(out).size, 'bytes');
await browser.close();
