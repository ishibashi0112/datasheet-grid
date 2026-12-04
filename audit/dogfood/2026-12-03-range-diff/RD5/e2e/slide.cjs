// 人の枠が動くときに滑るか(motion auto / off)、枠の上からセルを押して編集できるか
const { open, shot } = require('./lib.cjs');
(async () => {
  for (const motion of ['auto', 'off']) {
    const { browser, page, logs } = await open(`http://localhost:5675/?presence=off${motion === 'off' ? '&motion=off' : ''}`);
    const sel = '[data-ssg-range-decoration="u-sato"]';
    const before = await page.evaluate((s) => { const e = document.querySelector(s); return { style: e.getAttribute('style'), transition: getComputedStyle(e).transition, rect: e.getBoundingClientRect().toJSON() }; }, sel);
    // 2 行下 + 2 列右へ動かす
    await page.evaluate(() => { const a = window.__app; const keys = a.rawRows().map((r) => r.id); a.setPeople((l) => l.map((p, i) => (i === 0 ? { ...p, rowKey: keys[6], columnKey: 'role' } : p))); });
    const samples = [];
    for (let i = 0; i < 12; i++) { samples.push(await page.evaluate((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); const els = document.querySelectorAll(s).length; return `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} n=${els}`; }, sel)); await page.waitForTimeout(25); }
    console.log(motion, 'transition:', before.transition);
    console.log(motion, 'samples:', samples.join(' | '));
    // 枠の上からセルを押して編集
    const cell = page.locator('.ssg-body-row[data-row-key="S-00010"] [data-ssg-col-key="staff"]'); // 確認中(塗り)の中
    await cell.dblclick();
    await page.waitForTimeout(200);
    const ed = await page.evaluate(() => document.activeElement?.className);
    await page.keyboard.press('Control+a');
    await page.keyboard.type('abc');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const v = await page.evaluate(() => window.__app.rawRows().find((r) => r.id === 'S-00010').staff);
    console.log(motion, 'dblclick under fill deco -> focus', ed, 'value', v);
    // エディタを開いたまま範囲の飾りと重なる見た目
    await page.locator('.ssg-body-row[data-row-key="S-00011"] [data-ssg-col-key="store"]').dblclick();
    await page.waitForTimeout(300);
    await shot(page, `editor-under-deco-${motion}`);
    await page.keyboard.press('Escape');
    console.log(logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 1000));
    await browser.close();
  }
})();
