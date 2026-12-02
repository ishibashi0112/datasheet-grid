const { chromium } = require('playwright');
(async () => {
  for (const q of ['', '?ime']) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text()));
    await page.goto('http://localhost:5644/min/lasttab.html' + q);
    await page.waitForSelector('.ssg-body-row');
    const f = () => page.evaluate(() => { const a = document.activeElement; return a.tagName + (a.textContent ? ':' + a.textContent.slice(0, 10) : '') + '.' + (a.className || ''); });
    const s = async (l) => console.log(q || '(no ime)', l.padEnd(24), 'rows=', await page.evaluate(() => window.__rows.length), 'act=', JSON.stringify(await page.evaluate(() => window.__g().getActiveCell())), 'focus=', await f(), 'new=', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
    // 入力行の品名をクリックして打つ
    await page.click('[data-ssg-new-row] .ssg-body-cell >> nth=0');
    await page.keyboard.type('banana');
    await page.keyboard.press('Tab'); // 確定して数量へ(下書き)
    await s('after name + Tab');
    await page.keyboard.press('Tab'); // 下書きの最後の列で Tab(編集していない)
    await s('Tab on last col');
    await page.waitForTimeout(300);
    await s('after 300ms');
    await browser.close();
  }
})();
