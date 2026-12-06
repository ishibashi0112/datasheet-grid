// 結合した部署を直す(直せない行を含む)・元に戻す・保存
const { open, pt, state, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const info = await page.evaluate(() => {
    const rows = window.__rows();
    const eigyo = rows.filter((r) => r.dept === '営業部');
    return { total: eigyo.length, active: eigyo.filter((r) => r.active).length, retiredIds: eigyo.filter((r) => !r.active).map((r) => r.id) };
  });
  console.log('営業部', JSON.stringify(info));
  // 退職者が先頭行のケースもあるか
  const p = await pt(page, 10, 'dept');
  await page.mouse.dblclick(p.x, p.y);
  await page.waitForTimeout(200);
  const editorInfo = await page.evaluate(() => {
    const ed = document.querySelector('.ssg-cell-editor, input:focus, textarea:focus');
    const r = ed && ed.getBoundingClientRect();
    return { tag: document.activeElement.tagName, val: document.activeElement.value, rect: r && { x: r.x, y: r.y, w: r.width, h: r.height }, cls: ed && ed.className };
  });
  console.log('editor', JSON.stringify(editorInfo));
  await shot(page, 't04-editor-open');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('営業本部');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => {
    const log = window.__rowsChangeLog;
    const rows = window.__rows();
    const ch = window.__grid.getChanges();
    return {
      calls: log.length,
      changedIds: log.map((e) => e.changed.length),
      fields: [...new Set(log.flatMap((e) => e.changed.flatMap((c) => Object.keys(c.fields))))],
      wroteToRetired: log.flatMap((e) => e.changed).filter((c) => !rows.find((r) => r.id === c.id).active).map((c) => c.id),
      wroteOutsideDept: log.flatMap((e) => e.changed).filter((c) => c.fields.dept && c.fields.dept[0] !== '営業部').map((c) => c.id),
      changes: { rowCount: ch.rowCount, cellCount: ch.cellCount },
      unsavedText: document.querySelector('[data-testid=unsaved]').textContent,
      deptValues: [...new Set(rows.slice(0, 165).map((r) => r.dept))],
      active: window.__grid.getActiveCell(),
    };
  });
  console.log('after edit', JSON.stringify(after));
  await page.evaluate(() => window.__grid.scrollToRow(0));
  await page.waitForTimeout(300);
  await shot(page, 't04-after-edit');
  // 結合の様子
  const spans = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned[data-ssg-col-key=dept], .ssg-body-cell--spanned[data-ssg-col-key=team]')].map((el) => `${el.getAttribute('data-ssg-col-key')}:${el.closest('[data-row-key]').getAttribute('data-row-key')}x${el.getAttribute('data-ssg-row-span')}=${el.textContent}`));
  console.log('spans', spans.join(' '));
  // 元に戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  const undo = await page.evaluate(() => ({ calls: window.__rowsChangeLog.length, last: window.__rowsChangeLog.at(-1).changed.length, changes: window.__grid.getChanges().rowCount, depts: [...new Set(window.__rows().slice(0, 165).map((r) => r.dept))] }));
  console.log('undo', JSON.stringify(undo));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  const redo = await page.evaluate(() => ({ calls: window.__rowsChangeLog.length, last: window.__rowsChangeLog.at(-1).changed.length, changes: window.__grid.getChanges().rowCount }));
  console.log('redo', JSON.stringify(redo));
  // 保存(必ず成功)
  await page.evaluate(() => { window.__forceSaveOk = true; });
  await page.click('[data-testid=save]');
  await page.waitForTimeout(1200);
  const saved = await page.evaluate(() => ({ payloadLen: window.__saveLog.at(-1).length, sample: window.__saveLog.at(-1).slice(0, 2), keys: [...new Set(window.__saveLog.at(-1).flatMap((i) => Object.keys(i.changes)))], changesAfter: window.__grid.getChanges().rowCount, db: window.__db().filter((r) => r.dept === '営業本部').length }));
  console.log('saved', JSON.stringify(saved));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
