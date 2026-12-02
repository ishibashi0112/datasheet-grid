// 時刻の打ち方の続き・グリッドの中の別のセルを押したとき・空のセルの ↑
const { start, BASE } = require('./v2common.cjs');

(async () => {
  const h = await start('v2a2');
  const { page, step, key, type, typeJa, settle, cell, editorInfo, rowValue } = h;
  // 時計を 2026-12-02 10:07(東京)に止める
  await page.clock.install({ time: new Date('2026-12-02T10:07:00+09:00') });
  await page.goto(`${BASE}/#v2-orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);

  await step('time:variants', async () => {
    const res = {};
    const cases = [[3, '3pm'], [4, '9.30'], [6, '9時半'], [7, '１７４５'], [8, '9'], [9, '0930'], [10, '9:5'], [11, '24:00'], [12, '12am'], [13, '午前0時'], [14, '9時30分']];
    for (const [id, text] of cases) {
      await cell(id, 'startTime').click();
      await key('F2');
      await settle(120);
      await page.keyboard.press('Control+a');
      await typeJa(text);
      await key('Enter');
      await settle(200);
      const info = await editorInfo();
      res[text] = info.open ? `OPEN: ${info.alerts.join('/')}` : await rowValue(id, 'startTime');
      if (info.open) await key('Escape');
    }
    return res;
  });
  await step('date:variants', async () => {
    const res = {};
    const cases = [[3, '2026年12月5日'], [4, '20261205'], [6, '12/5'], [7, '１２／５'], [8, '2027-1-3'], [9, '3/15/2026'], [10, '15/3']];
    for (const [id, text] of cases) {
      await cell(id, 'workDate').click();
      await key('F2');
      await settle(150);
      await page.keyboard.press('Control+a');
      await typeJa(text);
      await key('Enter');
      await settle(200);
      const info = await editorInfo();
      res[text] = info.open ? `OPEN: ${info.alerts.join('/')}` : await rowValue(id, 'workDate');
      if (info.open) await key('Escape');
    }
    return res;
  });
  await step('datetime:variants', async () => {
    const res = {};
    const cases = [[3, '2026年12月5日 9時'], [4, '12/5T9:30'], [6, '1205 930'], [7, '3pm'], [8, '2026-12-05T09:30+09:00'], [9, '12/5 25:00']];
    for (const [id, text] of cases) {
      const before = await rowValue(id, 'completedAt');
      await cell(id, 'completedAt').click();
      await key('F2');
      await settle(150);
      await page.keyboard.press('Control+a');
      await typeJa(text);
      await key('Enter');
      await settle(200);
      const info = await editorInfo();
      res[text] = info.open ? `OPEN: ${info.alerts.join('/')}` : `${before} -> ${await rowValue(id, 'completedAt')}`;
      if (info.open) await key('Escape');
    }
    return res;
  });
  await step('empty-cell-arrows (clock 10:07)', async () => {
    const res = {};
    await cell(20, 'startTime').click();
    await key('Delete');
    await settle();
    for (const k of ['ArrowUp', 'ArrowDown']) {
      await key('F2');
      await settle(150);
      await key(k);
      res[`time ${k}`] = (await editorInfo()).inputs[0]?.value;
      await key('Escape');
      await settle(150);
    }
    await cell(20, 'workDate').click();
    await key('Delete');
    await settle();
    for (const k of ['ArrowUp', 'ArrowDown']) {
      await key('F2');
      await settle(250);
      await key(k);
      res[`date ${k}`] = (await editorInfo()).inputs[0]?.value;
      await key('Escape');
      await settle(150);
    }
    await cell(20, 'completedAt').click();
    await key('Delete');
    await settle();
    for (const k of ['ArrowUp', 'ArrowDown']) {
      await key('F2');
      await settle(250);
      await key(k);
      res[`datetime ${k}`] = (await editorInfo()).inputs[0]?.value;
      await key('Escape');
      await settle(150);
    }
    return res;
  });
  await step('click-other-cell-while-typing', async () => {
    const res = {};
    for (const [col, text] of [['startTime', '1111'], ['workDate', '1111'], ['completedAt', '11/11 11:11'], ['title', 'X']]) {
      const before = await rowValue(21, col);
      await cell(21, col).click();
      await type(text);
      await settle(150);
      await cell(22, 'code').click();
      await settle(300);
      res[col] = `${before} -> ${await rowValue(21, col)} (open=${(await editorInfo()).open})`;
    }
    return res;
  });
  await step('click-outside-grid-while-typing', async () => {
    const res = {};
    for (const [col, text] of [['startTime', '1212'], ['workDate', '1212'], ['title', 'Y']]) {
      const before = await rowValue(23, col);
      await cell(23, col).click();
      await type(text);
      await settle(150);
      await page.locator('h2').click();
      await settle(300);
      res[col] = `${before} -> ${await rowValue(23, col)}`;
    }
    return res;
  });
  await step('datetime:today-button', async () => {
    await cell(24, 'completedAt').dblclick();
    await settle(500);
    await page.locator('[role="dialog"]').first().getByRole('button', { name: '今日' }).click();
    await settle(200);
    const info = await editorInfo();
    if (info.open) await key('Enter');
    await settle();
    return { openAfterToday: info.open, value: await rowValue(24, 'completedAt') };
  });
  await h.finish('scenario-v2a2.json');
})();
