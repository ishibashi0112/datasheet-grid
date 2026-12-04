// ポートを使わずに dist をページへ出す(page.route)
const fs = require('fs')
const path = require('path')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
module.exports.serveDist = async (context, origin, dir) => {
  await context.route(origin + '/**', (route) => {
    const u = new URL(route.request().url())
    let p = path.join(dir, decodeURIComponent(u.pathname))
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html')
    if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: 'not found' })
    route.fulfill({ status: 200, body: fs.readFileSync(p), contentType: TYPES[path.extname(p)] || 'application/octet-stream' })
  })
}
