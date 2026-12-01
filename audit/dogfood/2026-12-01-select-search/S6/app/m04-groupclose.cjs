// 最小再現: 編集中にその列が入るグループを閉じる(開閉のボタンをマウスで)
const { open, editorState, shot } = require('./lib.cjs');
const base = process.argv[2]; const tag = process.argv[3];
(async () => {
  const out = [];
  for (const key of ['txt', 'free']) {
    const { browser, page, logs } = await open(base + '?case=groupclose');
    const cell = page.locator(`.ssg-body-row[data-pane=center][data-row-key="1"] [data-ssg-col-key="${key}"]`).first();
    await cell.click();
    await page.keyboard.type('abc');
    await page.waitForTimeout(150);
    const mid = await editorState(page);
    await page.locator('.ssg-col-group-cell button').first().click();
    await page.waitForTimeout(400);
    const st = await editorState(page);
    const v = await page.evaluate((key) => window.__rows[0][key], key);
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map(e => e.getAttribute('data-ssg-col-key')).join(','));
    out.push({ tag, key, typed: mid.value, afterClose: { open: st.open, value: v }, headers: hidden, logs: logs.filter(l => !l.includes('DevTools')) });
    await browser.close();
  }
  for (const o of out) console.log(JSON.stringify(o));
})();
