// 何も書き換えていない表の DOM の形(クラス・属性・要素の数)を控える
const { chromium } = require('playwright');
const path = require('path');
const { sleep, writeJson } = require('./lib.cjs');
const label = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const out = {};
  for (const view of ['orders', 'prices', 'ssrm', 'tree', 'group', 'labels']) {
    await page.goto(`http://localhost:5676/?view=${view}`);
    await page.waitForSelector('.ssg-body-row');
    await sleep(800);
    out[view] = await page.evaluate(() => {
      const root = document.querySelector('.ssg-root');
      const els = [...root.querySelectorAll('*')];
      const classes = {};
      const attrs = {};
      for (const el of els) {
        for (const c of el.classList) classes[c] = (classes[c] || 0) + 1;
        for (const a of el.getAttributeNames()) if (a.startsWith('data-') || a.startsWith('aria-')) attrs[a] = (attrs[a] || 0) + 1;
      }
      const portals = [...document.body.children].filter((c) => c.id !== 'root').map((c) => c.className || c.tagName);
      const rootAttrs = Object.fromEntries(root.getAttributeNames().map((n) => [n, root.getAttribute(n)]));
      const cs = getComputedStyle(root);
      const tokens = {};
      for (const name of ['--ssg-accent', '--ssg-unsaved-indicator', '--ssg-diff-changed', '--ssg-range-decoration']) tokens[name] = cs.getPropertyValue(name).trim();
      return { count: els.length, classes, attrs, rootAttrs, portals, tokens };
    });
  }
  writeJson(path.join(__dirname, '..', 'out', `dom-${label}.json`), out);
  await browser.close();
})();
