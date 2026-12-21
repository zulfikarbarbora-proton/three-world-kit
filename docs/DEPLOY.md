# Deploy

## Static build (works anywhere)
```bash
npm install
npm run build        # dist/
npx vite preview --host 0.0.0.0 --port 3000
# or any static file server, e.g.:
npx serve dist -l 3000
```
No runtime deps; the scene runs fully client-side.

## ZCode Sites
ZCode Sites unpacks a stage directory to `/app` and runs `bash start.sh` on port 3000.

1. Build: `npm run build` → `dist/`.
2. Stage `.zcode-site/stage/`:
   ```
   dist/
   static-server.mjs
   start.sh
   ```
3. `start.sh`:
   ```bash
   #!/usr/bin/env bash
   set -euo pipefail
   cd "$(dirname "${BASH_SOURCE[0]}")"
   SITE_DIR=dist
   export SPA_FALLBACK=1
   export PORT="${PORT:-3000}"
   exec node static-server.mjs "$SITE_DIR"
   ```
4. `node <zcode-site> check .zcode-site/stage` → expect `{"status":"live","httpStatus":200}`.
5. `node <zcode-site> deploy .zcode-site/stage --new --name "..." --prefix ...`

Runtime: Debian 12 x86-64, Node 24, 1 vCPU / 1 GB, package ≤200 MB, no secrets, one HTTP service. `/` must answer 200 on 0.0.0.0:3000 within 90 s. Verify by screenshotting the public URL and re-running `tools/compare.py`.

## Gotchas
- Start dev servers detached (`setsid nohup ... &`) or they die when the command returns.
- Use relative asset URLs and `base: '/'`.
- Keep debug pages out of the build root.
- The static server ignores query strings for file resolution; SPA fallback is for unknown extensionless paths.
