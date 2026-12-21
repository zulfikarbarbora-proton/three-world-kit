// Resolve Playwright from the local project, an env override, or a global install.
const candidates = [
  process.env.PLAYWRIGHT_MODULE,
  'playwright',
  '/home/z/.npm-global/lib/node_modules/playwright/index.js'
].filter(Boolean);

// Try each Playwright install until one launches a browser (a package can exist
// but its browser build may be missing). This makes the tools work with a local
// install, a global install, or PLAYWRIGHT_MODULE.
export async function launchBrowser(args) {
  let lastErr;
  for (const c of candidates) {
    try {
      const m = await import(c);
      const { chromium } = m.default ?? m;
      return await chromium.launch({ args });
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    'Playwright not usable. Install it with `npm i -D playwright && npx playwright install chromium`, ' +
    'or set PLAYWRIGHT_MODULE to an existing playwright entry point. Last error: ' + (lastErr?.message || lastErr)
  );
}

export const SWIFTSHADER_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-sandbox',
  '--no-sandbox'
];
