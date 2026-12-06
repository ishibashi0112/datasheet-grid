// 最小再現(min.html): F1 Shift+矢印 / F2 End / F3 列を隠す / F4 右クリックの取り消し / F5 すべて置換の数
const { chromium } = require('playwright');
(async () => {
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 760 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5761' });
  const logs = [];
  async function fresh() {
    const page = await ctx.newPage();
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto('http://localhost:5761/min.html');
    await page.waitForFunction(() => window.__mgrid);
    await page.waitForTimeout(300);
    return page;
  }
  const g = (page, fn) => page.evaluate(fn);
  const cellPt = (page, rk, ck) => page.evaluate(({ rk, ck }) => { const h = document.querySelector(`[role=columnheader][data-ssg-col-key="${ck}"]`).getBoundingClientRect(); const r = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] [role=rowheader]`).getBoundingClientRect(); return { x: h.x + h.width / 2, y: r.y + r.height / 2 }; }, { rk, ck });
  const sel = (page) => page.evaluate(() => JSON.stringify(window.__mgrid.getSelection().range));
  // F1
  let page = await fresh();
  let p = await cellPt(page, 4, 'name'); await page.mouse.click(p.x, p.y);
  pr('F1 氏名4 を押す', await sel(page));
  await page.keyboard.press('Shift+ArrowLeft'); pr('F1 Shift+← (チーム 第一 1..8)', await sel(page));
  await page.keyboard.press('Shift+ArrowRight'); pr('F1 Shift+→ で戻す(期待: 氏名4 の 1 セル {3,2}-{3,2})', await sel(page));
  await page.close();
  // F2
  page = await fresh();
  p = await cellPt(page, 6, 'name'); await page.mouse.click(p.x, p.y);
  await page.keyboard.press('Home'); pr('F2 氏名6 → Home', await g(page, () => window.__mgrid.getActiveCell()));
  await page.keyboard.press('End'); pr('F2 → End(期待: 行 6 = row 5)', await g(page, () => window.__mgrid.getActiveCell()));
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  pr('F2 ←←← で部署へ', await g(page, () => window.__mgrid.getActiveCell()));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); pr('F2 →→(覚えた行で出る)', await g(page, () => window.__mgrid.getActiveCell()));
  await page.keyboard.press('Control+ArrowLeft'); await page.keyboard.press('Control+ArrowRight'); pr('F2 Ctrl+← Ctrl+→(期待: 同じ行)', await g(page, () => window.__mgrid.getActiveCell()));
  await page.close();
  // F3
  page = await fresh();
  p = await cellPt(page, 3, 'dept'); await page.mouse.click(p.x, p.y);
  pr('F3 部署の結合を選ぶ', await sel(page));
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300);
  await (await page.$('[role=menuitem]:has-text("列の表示")')).click(); await page.waitForTimeout(300);
  const cb = await page.evaluate(() => { const t = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === '部署' && e.closest('[role=dialog]')); const r = t.getBoundingClientRect(); return { x: r.x - 20, y: r.y + r.height / 2 }; });
  await page.mouse.click(cb.x, cb.y); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  pr('F3 部署を隠した後の選択(期待: チーム 第一の結合 {0,0}-{7,0})', await sel(page));
  await page.evaluate(() => navigator.clipboard.writeText('X'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  pr('F3 1 つの値を貼る → 書いた行', await g(page, () => window.__log.at(-1)));
  await page.screenshot({ path: '../shots/min-F3.png' });
  await page.close();
  // F4
  page = await fresh();
  p = await cellPt(page, 5, 'team'); await page.mouse.dblclick(p.x, p.y); await page.keyboard.press('Control+a'); await page.keyboard.type('営業1課'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  pr('F4 チーム 第一(1..8)を直す → 書いた行', await g(page, () => window.__log.at(-1)), await g(page, () => window.__mgrid.getChanges().rowCount));
  p = await cellPt(page, 5, 'team'); await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(300);
  await (await page.$('[role=menuitem]:has-text("このセルの変更を取り消す")')).click(); await page.waitForTimeout(300);
  pr('F4 右クリック「このセルの変更を取り消す」→ 書いた行(期待: 1..8)', await g(page, () => window.__log.at(-1)), 'のこりの未保存', await g(page, () => window.__mgrid.getChanges().rowCount));
  await page.screenshot({ path: '../shots/min-F4.png' });
  await page.close();
  // F5
  page = await fresh();
  const r = await g(page, async () => { window.__mgrid.openFind({ query: '第一', replace: true }); await new Promise((res) => setTimeout(res, 600)); const before = document.querySelector('.ssg-find-bar').innerText.replace(/\s+/g, ' '); const res = await window.__mgrid.replaceAll('第1'); await new Promise((r2) => setTimeout(r2, 300)); return { before, res, after: document.querySelector('.ssg-find-bar').innerText.replace(/\s+/g, ' ') }; });
  pr('F5 すべて置換(検索は 2 件と数える)', r);
  await page.close();
  pr('console', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')));
  await browser.close();
})();
