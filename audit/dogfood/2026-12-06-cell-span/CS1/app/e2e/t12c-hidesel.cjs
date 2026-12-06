const path = require('path');
const { open, state, shot, clickCell } = require('./lib.cjs');
(async () => {
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  async function hideViaPanel(page, title) {
    await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400);
    await (await page.$('[role=menuitem]:has-text("列の表示")')).click(); await page.waitForTimeout(400);
    const cb = await page.evaluate((title) => { const t = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === title && e.getBoundingClientRect().x > 1000); const r = t.getBoundingClientRect(); return { x: r.x - 20, y: r.y + r.height / 2 }; }, title);
    await page.mouse.click(cb.x, cb.y); await page.waitForTimeout(400);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  }
  for (const [label, opts, sel] of [
    ['span: 部署の結合を選んで部署を隠す', {}, async (page) => { await clickCell(page, 5, 'dept'); }],
    ['nospan: 部署 1..159 を範囲で選んで部署を隠す', { query: '?nospan=1' }, async (page) => { await clickCell(page, 1, 'dept'); await page.keyboard.press('Shift+Control+ArrowDown'); }],
    ['nospan 1.15.0: 同じ', { query: '?nospan=1', dist: path.resolve(__dirname, '../../app115/dist') }, async (page) => { await clickCell(page, 1, 'dept'); await page.keyboard.press('Shift+Control+ArrowDown'); }],
    ['span: 在籍 5..12 を選んで役職を隠す', {}, async (page) => { await clickCell(page, 6, 'active'); }],
    ['span: 氏名 5 を選んで部署を隠す', {}, async (page) => { await clickCell(page, 5, 'name'); }],
  ]) {
    const { browser, page } = await open(opts);
    await sel(page);
    pr(label, 'before', await state(page));
    await hideViaPanel(page, label.includes('役職') ? '役職' : '部署');
    pr('   after', await state(page), await page.evaluate(() => [...document.querySelectorAll('[role=columnheader][data-ssg-col-key]')].map((h) => h.getAttribute('data-ssg-col-key')).join(',')));
    await browser.close();
  }
})();
