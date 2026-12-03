// 最小の再現: (1) 最後の当たりを置換したボタンが使えなくなりフォーカスが body へ
// (2) 開いたままの検索バーへ Ctrl+F / Ctrl+H で戻れない
// (3) select の名前を同じ候補の値にする置換の知らせ
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5664';
(async () => {
  const browser = await chromium.launch();
  for (const ime of ['0', '1']) {
    const page = await browser.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto(`${BASE}/?min=1&ime=${ime}&replace=${process.env.REPLACE ?? '1'}`);
    await page.waitForSelector('.ssg-body-cell');
    const act = () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}${a.getAttribute('aria-label') ? '(' + a.getAttribute('aria-label') + ')' : ''}${a.textContent && a.tagName === 'BUTTON' ? '[' + a.textContent + ']' : ''}`; });
    await page.locator('.ssg-body-cell').first().click();
    const findKey = process.env.REPLACE === '0' ? 'Control+f' : 'Control+h';
    await page.keyboard.press(findKey);
    await page.keyboard.type('旧社名');
    await page.waitForTimeout(300);
    console.log(`ime=${ime}: 開いた`, await act());
    if (process.env.REPLACE !== '0') {
      for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); if ((await act()).includes('すべて置換')) break; }
      // 置換後の欄は空のまま(空で置換)ではなく打っておく
      await page.locator('.ssg-find-bar-input').nth(1).fill('新社名');
      await page.locator('.ssg-find-bar-text-btn', { hasText: 'すべて置換' }).focus();
      console.log(`ime=${ime}: すべて置換にフォーカス`, await act());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      console.log(`ime=${ime}: すべて置換の後`, await act(), await page.evaluate(() => document.querySelector('.ssg-find-bar-message')?.textContent));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      console.log(`ime=${ime}: Esc の後 検索バー=${await page.evaluate(() => !!document.querySelector('.ssg-find-bar'))}`, await act());
      await page.keyboard.press('Control+z');
      await page.waitForTimeout(200);
      console.log(`ime=${ime}: Ctrl+Z の後`, await page.evaluate(() => document.querySelector('.ssg-body-cell')?.textContent));
    }
    // (2)
    await page.locator('.ssg-body-cell').nth(1).click();
    if (!(await page.evaluate(() => !!document.querySelector('.ssg-find-bar')))) await page.keyboard.press(findKey);
    await page.locator('.ssg-find-bar-input').first().fill('本店');
    await page.waitForTimeout(300);
    await page.locator('.ssg-body-cell').nth(1).click();
    console.log(`ime=${ime}: 開いたまま表を押した`, await act());
    await page.evaluate(() => { window.__kd = []; window.addEventListener('keydown', (e) => { if (e.ctrlKey) setTimeout(() => window.__kd.push(`${e.key} prevented=${e.defaultPrevented}`)); }, true); });
    await page.keyboard.press('Control+f');
    await page.waitForTimeout(150);
    console.log(`ime=${ime}: 開いたまま Ctrl+F`, await act());
    await page.keyboard.press('Control+h');
    await page.waitForTimeout(150);
    console.log(`ime=${ime}: 開いたまま Ctrl+H`, await act(), await page.evaluate(() => window.__kd));
    if (process.env.REPLACE !== '0') {
      // (3)
      await page.locator('.ssg-find-bar-input').first().fill('経理');
      await page.waitForTimeout(300);
      await page.locator('.ssg-find-bar-input').nth(1).fill('a');
      const before = await page.evaluate(() => window.__minLog.length);
      await page.locator('.ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
      await page.waitForTimeout(400);
      console.log(`ime=${ime}: 「経理」→「a」(同じ候補の値)`, await page.evaluate(() => document.querySelector('.ssg-find-bar-message')?.textContent), 'onRowsChange', (await page.evaluate(() => window.__minLog.length)) - before, '回', '残りの当たり', await page.evaluate(() => document.querySelector('.ssg-find-bar-count')?.textContent));
    }
    console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
    await page.close();
  }
  await browser.close();
})();
