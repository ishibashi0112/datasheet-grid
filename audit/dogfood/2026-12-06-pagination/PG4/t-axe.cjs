// axe-core で 読み込み中(骨組みの行)・ページ送り・ダイアログ・縮んだページ送り を検査
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.URL || 'http://localhost:5684/';
const AXE = path.join(__dirname, 'node_modules/axe-core/axe.min.js');

async function runAxe(page, label, include) {
  await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(async (include) => {
    const r = await window.axe.run(include ? { include: [include] } : document, { resultTypes: ['violations', 'incomplete'] });
    const pick = (list) =>
      list.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} :: ${(n.failureSummary || '').split('\n').slice(0, 3).join(' / ')}`),
        count: v.nodes.length,
      }));
    return { violations: pick(r.violations), incomplete: pick(r.incomplete).filter((v) => /aria|list|button|nav|name|role/.test(v.id)) };
  }, include);
  console.log(`=== ${label}`);
  console.log(JSON.stringify(res, null, 1));
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current);
  await page.waitForTimeout(200);
  await runAxe(page, '読み込み中(骨組みの行)', '.app > .grid-wrap');
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(1200);
  await runAxe(page, '読み込み後 1 ページ目', '.app > .grid-wrap');
  await page.evaluate(() => window.__pg4.main.current.setPage(5));
  await page.waitForTimeout(800);
  await runAxe(page, '6 ページ目', '.app > .grid-wrap');
  // 再読み込み(行がある間の loading)
  await page.locator('.actions button', { hasText: '再読み込み' }).click();
  await page.waitForTimeout(300);
  await runAxe(page, '読み込み直し中(行あり)', '.app > .grid-wrap');
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);
  // 縮んだページ送り
  await page.setViewportSize({ width: 800, height: 800 });
  await page.waitForTimeout(500);
  await runAxe(page, '縮んだページ送り(幅 800)', '.app > .grid-wrap');
  await page.setViewportSize({ width: 1280, height: 800 });
  // ダイアログ
  await page.locator('button', { hasText: 'ダイアログで開く' }).click();
  await page.waitForTimeout(800);
  await runAxe(page, 'ダイアログ', 'dialog');
  await browser.close();
})();
