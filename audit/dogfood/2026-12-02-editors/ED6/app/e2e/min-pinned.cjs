// 最小再現: 固定行の複数選択 / グリッドの外の入力欄へ移ったとき / 幅の足りないセルのツールチップ
const { start, BASE } = require('./v2common.cjs');
(async () => {
  const h = await start('minp');
  const { page, step, shot, key, type, typeJa, settle, cell, rowValue, editorInfo } = h;
  await page.goto(`${BASE}/#min-pinned`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('pinned-cells', async () => {
    await shot('min-pinned', { clip: { x: 0, y: 0, width: 800, height: 260 } });
    return page.evaluate(() => [...document.querySelectorAll('.ssg-pinned-row[data-pane="center"] [data-ssg-col-key], .ssg-body-row[data-pane="center"][data-row-key="1"] [data-ssg-col-key]')].map((c) => `${c.closest('.ssg-pinned-row') ? 'pinned' : 'body'}:${c.getAttribute('data-ssg-col-key')}:${c.querySelectorAll('.ssg-multi-select-chip').length}chips:${c.querySelectorAll('input[type=checkbox],[role=checkbox]').length}cb:${c.innerText.replace(/\s+/g, ' ')}`));
  });
  await step('outside-input-while-typing', async () => {
    const res = {};
    for (const [col, text] of [['start', '1212'], ['day', '1212'], ['note', 'Y']]) {
      const before = await rowValue(1, col);
      await cell(1, col).click();
      await type(text);
      await settle(150);
      await page.getByTestId('outside').click();
      await settle(300);
      res[col] = `${before} -> ${await rowValue(1, col)} (focus=${await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))})`;
    }
    return res;
  });
  await step('outside-tab-while-typing', async () => {
    const res = {};
    for (const [col, text] of [['start', '1313'], ['day', '1313']]) {
      const before = await rowValue(2, col);
      await cell(2, col).click();
      await type(text);
      await settle(150);
      // フォーカスを外へ(ページのほかの要素に直接 focus())
      await page.evaluate(() => document.querySelector('[data-testid="outside"]').focus());
      await settle(300);
      res[col] = `${before} -> ${await rowValue(2, col)}`;
    }
    return res;
  });
  await step('tooltip-truncated-text-vs-chips', async () => {
    // メモを長くして未保存にし、タグも 3 つにして未保存に
    await cell(1, 'note').click();
    await typeJa('とても長いメモの文字でセルに入りきらない');
    await key('Enter');
    await settle(200);
    await cell(2, 'tags').click();
    await key('Enter');
    await settle(300);
    for (let i = 0; i < 3; i++) { await key('ArrowDown'); await key(' '); }
    await key('Enter');
    await settle(300);
    const out = {};
    for (const [id, col] of [[1, 'note'], [2, 'tags']]) {
      await page.mouse.move(5, 5);
      await settle(300);
      await cell(id, col).hover();
      await settle(1100);
      out[`${id}:${col}`] = { tip: await page.locator('[role="tooltip"]').allInnerTexts(), data: await cell(id, col).getAttribute('data-ssg-tooltip'), desc: await cell(id, col).getAttribute('aria-description') };
      await shot(`min-tip-${col}`, { clip: { x: 0, y: 0, width: 800, height: 320 } });
    }
    return out;
  });
  await h.finish('min-pinned.json');
})();
