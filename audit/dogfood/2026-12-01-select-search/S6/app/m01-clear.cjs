// 最小再現: allowFreeText の列で F2 → 全部消す → Enter
const { open, editorState } = require('./lib.cjs');
const base = process.argv[2] ?? 'http://localhost:5616/mini/';
(async () => {
  const { browser, page, logs } = await open(base + '?case=clear');
  const cell = (id, key) => page.locator(`.ssg-body-row[data-pane=center][data-row-key="${id}"] [data-ssg-col-key="${key}"]`).first();
  const out = [];
  for (const [id, key, how] of [[1, 'a', 'F2'], [3, 'a', 'F2'], [2, 'a', 'dbl'], [1, 'txt', 'F2'], [4, 'a', 'type']]) {
    const c = cell(id, key);
    if (how === 'dbl') await c.dblclick(); else { await c.click(); if (how === 'F2') await page.keyboard.press('F2'); else { await page.keyboard.type('x'); } }
    await page.waitForTimeout(200);
    const before = await page.evaluate(([id, key]) => window.__rows.find(r => r.id === id)[key], [id, key]);
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Backspace');
    await page.waitForTimeout(150);
    const st = await editorState(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const after = await page.evaluate(([id, key]) => window.__rows.find(r => r.id === id)[key], [id, key]);
    out.push({ id, key, how, before, mid: { value: st.value, highlighted: st.highlighted }, after });
  }
  for (const o of out) console.log(JSON.stringify(o));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
