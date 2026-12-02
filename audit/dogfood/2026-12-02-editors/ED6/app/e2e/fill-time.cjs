// フィルハンドル: 時刻・日時・日付(カレンダー)の続き
const { start, BASE } = require('./v2common.cjs');
(async () => {
  const h = await start('fillt');
  const { page, step, key, type, settle, cell, rowsValue, dragFill, shot } = h;
  await page.goto(`${BASE}/#v2-orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);
  const setVal = async (id, col, text) => { await cell(id, col).click(); await key('F2'); await settle(80); await key('Control+a'); await type(text); await key('Enter'); await settle(150); };
  await step('fill:time-one', async () => {
    await setVal(2, 'startTime', '22:00');
    await cell(2, 'startTime').click();
    await dragFill(cell(5, 'startTime'));
    return await rowsValue([2, 3, 4, 5], 'startTime');
  });
  await step('fill:time-two', async () => {
    await setVal(6, 'startTime', '09:00');
    await setVal(7, 'startTime', '09:15');
    await cell(6, 'startTime').click();
    await page.keyboard.down('Shift'); await cell(7, 'startTime').click(); await page.keyboard.up('Shift');
    await dragFill(cell(10, 'startTime'));
    return await rowsValue([6, 7, 8, 9, 10], 'startTime');
  });
  await step('fill:datetime-one', async () => {
    await setVal(2, 'completedAt', '2026-12-31 17:00');
    await cell(2, 'completedAt').click();
    await dragFill(cell(4, 'completedAt'));
    return await rowsValue([2, 3, 4], 'completedAt');
  });
  await step('fill:datetime-two-diff-time', async () => {
    await setVal(6, 'completedAt', '2026-12-01 23:00');
    await setVal(7, 'completedAt', '2026-12-02 01:30');
    await cell(6, 'completedAt').click();
    await page.keyboard.down('Shift'); await cell(7, 'completedAt').click(); await page.keyboard.up('Shift');
    await dragFill(cell(9, 'completedAt'));
    return await rowsValue([6, 7, 8, 9], 'completedAt');
  });
  await step('fill:calendar-date-one', async () => {
    await setVal(2, 'workDate', '2026-12-31');
    await cell(2, 'workDate').click();
    await dragFill(cell(4, 'workDate'));
    await shot('fill-time');
    return await rowsValue([2, 3, 4], 'workDate');
  });
  await h.finish('fill-time.json');
})();
