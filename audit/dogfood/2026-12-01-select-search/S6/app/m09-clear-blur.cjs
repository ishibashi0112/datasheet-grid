const { open, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('http://localhost:5616/mini/?case=clear');
  const cell = (id, key) => page.locator(`.ssg-body-row[data-pane=center][data-row-key="${id}"] [data-ssg-col-key="${key}"]`).first();
  const out = [];
  for (const [id, end] of [[1, 'blur'], [2, 'Tab'], [5, 'ArrowDownEnter']]) {
    await cell(id, 'a').click(); await page.keyboard.press('F2'); await page.waitForTimeout(150);
    const before = await page.evaluate((id) => window.__rows.find(r => r.id === id).a, id);
    await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await page.waitForTimeout(100);
    if (end === 'blur') await page.click('[data-testid=outside]');
    else if (end === 'Tab') await page.keyboard.press('Tab');
    else { await page.keyboard.press('ArrowDown'); const s = await editorState(page); out.push({ downHighlights: s.highlighted }); await page.keyboard.press('Enter'); }
    await page.waitForTimeout(200);
    out.push({ id, end, before, after: await page.evaluate((id) => window.__rows.find(r => r.id === id).a, id) });
  }
  console.log(JSON.stringify(out));
  await browser.close();
})();
