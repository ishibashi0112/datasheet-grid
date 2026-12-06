// キーボードで並べ替え・絞り込み → 1 ページ目へ戻るか・読み上げ・行数
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';
const desc = () => {
  const el = document.activeElement;
  const label = el?.getAttribute('aria-label') || '';
  return `${el?.tagName.toLowerCase()}.${String(el?.className).split(' ')[0]}${label ? ` [${label}]` : ''}${el?.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}`;
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.addInitScript(() => {
    window.__liveLog = [];
    new MutationObserver(() => {
      const el = document.querySelector('.app > .grid-wrap .ssg-pager [aria-live]');
      if (!el) return;
      const t = el.textContent;
      if (window.__liveLog[window.__liveLog.length - 1] !== t) window.__liveLog.push(t);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const st = () =>
    page.evaluate(() => {
      const h = window.__pg4.main.current;
      const grid = document.querySelector('.app > .grid-wrap [role="grid"]');
      return { info: h.getPageInfo(), active: h.getActiveCell(), rowcount: grid.getAttribute('aria-rowcount'), live: window.__liveLog.slice(), log: window.__pg4.pageLog.map((p) => p.info.page) };
    });

  // 5 ページ目でアクティブセル → Alt+↓ で列メニュー → 並べ替え
  await page.evaluate(() => window.__pg4.main.current.setPage(4));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__pg4.main.current.selectCell(85, 1));
  await page.evaluate(() => window.__pg4.main.current.focus());
  await page.evaluate(() => (window.__liveLog.length = 0));
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  console.log('menu focus:', await page.evaluate(desc));
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()));
  console.log('menu items:', JSON.stringify(items));
  // 降順を選ぶ
  for (let i = 0; i < items.length; i++) {
    const t = await page.evaluate(() => document.activeElement?.textContent?.trim());
    if (t && t.includes('降順')) break;
    await page.keyboard.press('ArrowDown');
  }
  console.log('on:', await page.evaluate(() => document.activeElement?.textContent?.trim()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('after sort desc:', JSON.stringify(await st()), 'focus:', await page.evaluate(desc));

  // グローバルフィルターに「営業」と打つ
  await page.evaluate(() => window.__pg4.main.current.setPage(3));
  await page.waitForTimeout(300);
  await page.evaluate(() => (window.__liveLog.length = 0));
  await page.locator('.app > .grid-wrap .ssg-bar-input').focus();
  await page.keyboard.type('営業');
  await page.waitForTimeout(800);
  console.log('after global filter:', JSON.stringify(await st()));
  await page.screenshot({ path: 'shots/31-filtered.png' });
  // 絞った結果のページ数
  console.log('pager text:', await page.locator('.app > .grid-wrap .ssg-pager').textContent());
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(800);
  console.log('cleared filter:', JSON.stringify(await st()));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
