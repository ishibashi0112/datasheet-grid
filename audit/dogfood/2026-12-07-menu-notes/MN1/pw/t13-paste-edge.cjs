const { chromium } = require('playwright');
const { menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
(async () => {
  // A. クリップボードが空
  for (const variant of ['空', '許可なし', 'readText なし']) {
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 800 }, locale: 'ja-JP' });
    if (variant !== '許可なし') await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5781/' });
    const page = await context.newPage();
    const msgs = [];
    page.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
    if (variant === 'readText なし') await page.addInitScript(() => { Object.defineProperty(navigator.clipboard, 'readText', { value: undefined }); });
    await page.goto('http://localhost:5781/');
    await page.waitForFunction(() => window.__mn1 && window.__mn1.rows().length > 0 && window.__mn1.notes().length > 0);
    await page.waitForTimeout(300);
    if (variant === '空') await page.evaluate(() => navigator.clipboard.writeText(''));
    const n = await logLen(page);
    await rightClick(page, 'part-2', 'memo');
    const items = await menuItems(page);
    console.log(variant, 'menu の貼り付け', items.filter((x) => x.includes('貼り付け')));
    try { await page.getByRole('menuitem', { name: '貼り付け', exact: true }).click({ timeout: 2000 }); } catch (e) { console.log('  押せない'); await page.keyboard.press('Escape'); }
    await page.waitForTimeout(800);
    const memo = await page.evaluate(() => window.__mn1.rows().find((r) => r.id === 'part-2').memo);
    const hint = await page.evaluate(() => [...document.querySelectorAll('[role="status"], [role="alert"], .ssg-paste-hint, .ssg-toast, [class*="hint"]')].map((e) => e.className + ':' + e.textContent).filter((t) => t.trim().length > 0 && !t.includes('note-editor')));
    console.log('  part-2 備考', JSON.stringify(memo), 'onRowsChange', (await logSince(page, n)).length, '案内', JSON.stringify(hint));
    await page.screenshot({ path: `../shots/23-paste-${variant}.png` });
    console.log('  ', msgs.filter((m) => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
    await browser.close();
  }
})();
