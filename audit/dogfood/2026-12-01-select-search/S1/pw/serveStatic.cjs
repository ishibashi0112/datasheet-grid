// ポートを使わずに dist を Playwright の route で配る
const fs = require('fs');
const path = require('path');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
async function serveStatic(context, origin, dir) {
  await context.route(origin + '/**', (route) => {
    const u = new URL(route.request().url());
    let p = path.join(dir, decodeURIComponent(u.pathname));
    if (u.pathname.endsWith('/')) p = path.join(p, 'index.html');
    if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': types[path.extname(p)] || 'application/octet-stream' } });
  });
}
module.exports = { serveStatic };
