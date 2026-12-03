const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3662';
(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const name of ['empty', 'none', 'standard', 'find', 'replace', 'rich', 'both']) {
    const page = await browser.newPage();
    const js = new Map();
    page.on('response', async (res) => {
      const url = res.url();
      if (/\.js(\?|$)/.test(url)) { try { js.set(url, await res.body()); } catch {} }
    });
    await page.goto(`${BASE}/size/${name}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500); // idle preloads
    let raw = 0, gz = 0;
    for (const [, body] of js) { raw += body.length; gz += zlib.gzipSync(body, { level: 9 }).length; }
    out[name] = { files: js.size, raw, gz, urls: [...js.keys()].map((u) => u.split('/').pop()) };
    await page.close();
  }
  const base = out.empty.gz;
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(9), 'files', v.files, 'gzip', (v.gz / 1024).toFixed(2) + 'KB', 'minus empty', ((v.gz - base) / 1024).toFixed(2) + 'KB');
  console.log('find - standard', ((out.find.gz - out.standard.gz) / 1024).toFixed(2));
  console.log('replace - find', ((out.replace.gz - out.find.gz) / 1024).toFixed(2));
  console.log('rich - standard', ((out.rich.gz - out.standard.gz) / 1024).toFixed(2));
  console.log('both - standard', ((out.both.gz - out.standard.gz) / 1024).toFixed(2));
  require('fs').writeFileSync(__dirname + '/../../shots/sizes.json', JSON.stringify(out, null, 1));
  await browser.close();
})();
