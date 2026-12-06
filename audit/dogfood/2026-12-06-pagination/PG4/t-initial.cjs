// 最初の読み込みで onPageChange / aria-live / onStateChange が呼ばれるか
const { chromium } = require('playwright');
const BASE = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  for (const q of ['', '?page=7', '?page=99']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    // aria-live の中身の移り変わりを記録
    await page.addInitScript(() => {
      window.__liveLog = [];
      new MutationObserver(() => {
        document.querySelectorAll('.ssg-pager [aria-live]').forEach((el) => {
          const t = el.textContent;
          if (window.__liveLog[window.__liveLog.length - 1] !== t) window.__liveLog.push(t);
        });
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto(BASE + q);
    await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => ({
      pageLog: window.__pg4.pageLog.map((p) => `${p.grid}:${JSON.stringify(p.info)}`),
      live: window.__liveLog,
      info: window.__pg4.main.current.getPageInfo(),
      dialogInfo: window.__pg4.dialog.current?.getPageInfo(),
      url: location.search,
    }));
    console.log(`=== ${q || '(なし)'}`, JSON.stringify(r, null, 1));
    await context.close();
  }
  await browser.close();
})();
