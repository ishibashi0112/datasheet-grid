// 新しいエディタ: 時刻・日付のカレンダー・日時・行ごとのエディタ(作業台帳)
const { start, BASE } = require('./v2common.cjs');

(async () => {
  const h = await start('v2a');
  const { page, step, shot, key, type, typeJa, settle, cell, changes, editorInfo, rowValue } = h;
  await page.goto(`${BASE}/#v2-orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);

  await step('time:930', async () => {
    await cell(1, 'startTime').click();
    await type('930');
    await settle(200);
    const info = await editorInfo();
    await shot('time-typing');
    await key('Enter');
    await settle();
    return { info, value: await rowValue(1, 'startTime'), text: await cell(1, 'startTime').innerText() };
  });
  await step('time:ime-gogo3ji', async () => {
    await cell(2, 'startTime').click();
    await key('F2');
    await settle(150);
    await page.keyboard.press('Control+a');
    await typeJa('午後3時');
    await key('Enter');
    await settle();
    return { value: await rowValue(2, 'startTime') };
  });
  await step('time:variants', async () => {
    const res = {};
    for (const [i, text] of [[3, '3pm'], [4, '9.30'], [6, '9時半'], [7, '１７４５'], [8, '9']].entries()) {
      const id = [3, 4, 6, 7, 8][i];
      await cell(id, 'startTime').click();
      await key('F2');
      await settle(120);
      await page.keyboard.press('Control+a');
      await typeJa(text);
      await key('Enter');
      await settle(200);
      res[text] = await rowValue(id, 'startTime');
    }
    return res;
  });
  await step('time:arrow', async () => {
    await cell(9, 'startTime').click();
    await key('F2');
    await settle(150);
    const before = (await editorInfo()).inputs[0]?.value;
    await key('ArrowUp');
    await key('ArrowUp');
    const afterUp = (await editorInfo()).inputs[0]?.value;
    await key('ArrowDown');
    const afterDown = (await editorInfo()).inputs[0]?.value;
    await key('Enter');
    await settle();
    return { before, afterUp, afterDown, value: await rowValue(9, 'startTime') };
  });
  await step('time:arrow-empty', async () => {
    // 空のセル(id 7 は上で 17:45 にしたので id 10 の値を消してから)
    await cell(10, 'startTime').click();
    await key('Delete');
    await settle();
    await key('F2');
    await settle(150);
    await key('ArrowUp');
    const v = (await editorInfo()).inputs[0]?.value;
    await key('Escape');
    await settle();
    return { afterUpFromEmpty: v, now: new Date().toTimeString().slice(0, 5), value: await rowValue(10, 'startTime') };
  });
  await step('time:strict-invalid', async () => {
    await cell(11, 'startTime').click();
    await type('25:00');
    await key('Enter');
    await settle(300);
    const info = await editorInfo();
    await shot('time-invalid');
    await key('Escape');
    await settle();
    return { info, value: await rowValue(11, 'startTime') };
  });
  await step('time:blur-invalid', async () => {
    await cell(12, 'startTime').click();
    await type('abc');
    await cell(12, 'title').click();
    await settle(300);
    return { value: await rowValue(12, 'startTime'), editing: (await editorInfo()).open };
  });
  await step('time:tab-commit', async () => {
    await cell(13, 'startTime').click();
    await type('1015');
    await key('Tab');
    await settle(300);
    const bar = await page.locator('.ssg-bottom-bar, [class*="bar"]').last().innerText().catch(() => '');
    return { value: await rowValue(13, 'startTime'), bar: bar.replace(/\s+/g, ' ') };
  });

  // ---- 日付のカレンダー ----
  await step('date:typed-1224', async () => {
    await cell(1, 'workDate').click();
    await type('1224');
    await settle(400);
    const info = await editorInfo();
    await shot('calendar-typing');
    await key('Enter');
    await settle();
    return { info, value: await rowValue(1, 'workDate') };
  });
  await step('date:open-click-day', async () => {
    await cell(2, 'workDate').dblclick();
    await settle(500);
    const dlg = page.locator('[role="dialog"]').first();
    const label = await dlg.getAttribute('aria-label');
    const days = await dlg.locator('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || b.innerText).slice(0, 50));
    await shot('calendar-open');
    await dlg.locator('button[aria-label="2026-03-10"], button[name="2026-03-10"]').first().click().catch(async () => {
      await dlg.getByRole('button', { name: '2026-03-10' }).click();
    });
    await settle();
    return { label, days, value: await rowValue(2, 'workDate'), open: (await editorInfo()).open };
  });
  await step('date:month-nav-and-today-clear', async () => {
    await cell(3, 'workDate').dblclick();
    await settle(500);
    const dlg = page.locator('[role="dialog"]').first();
    const buttons = await dlg.locator('button').evaluateAll((bs) => bs.map((b) => `${b.getAttribute('aria-label') || ''}|${b.innerText}`).filter((t) => !/^\d{4}-\d{2}-\d{2}\|/.test(t)));
    const todayBtn = dlg.getByRole('button', { name: '今日' });
    await todayBtn.click();
    await settle();
    const v1 = await rowValue(3, 'workDate');
    await cell(4, 'workDate').dblclick();
    await settle(500);
    await page.locator('[role="dialog"]').first().getByRole('button', { name: 'クリア' }).click();
    await settle();
    const v2 = await rowValue(4, 'workDate');
    return { buttons, today: v1, cleared: v2 };
  });
  await step('date:escape', async () => {
    await cell(5, 'workDate').click();
    await type('2026/1/1');
    await key('Escape');
    await settle();
    return { value: await rowValue(5, 'workDate') };
  });
  await step('date:arrow', async () => {
    await cell(6, 'workDate').click();
    await key('F2');
    await settle(300);
    const before = (await editorInfo()).inputs[0]?.value;
    await key('ArrowUp');
    const after = (await editorInfo()).inputs[0]?.value;
    await key('Enter');
    await settle();
    return { before, after, value: await rowValue(6, 'workDate') };
  });
  await step('date:invalid', async () => {
    await cell(7, 'workDate').click();
    await type('2026/2/30');
    await key('Enter');
    await settle(300);
    const info = await editorInfo();
    await shot('calendar-invalid');
    await key('Escape');
    return { info, value: await rowValue(7, 'workDate') };
  });

  // ---- 日時 ----
  await step('datetime:typed', async () => {
    await cell(1, 'completedAt').click();
    await type('12/5 9:30');
    await settle(300);
    const info = await editorInfo();
    await shot('datetime-typing');
    await key('Enter');
    await settle();
    return { info, value: await rowValue(1, 'completedAt'), text: await cell(1, 'completedAt').innerText() };
  });
  await step('datetime:time-only', async () => {
    const before = await rowValue(2, 'completedAt');
    await cell(2, 'completedAt').click();
    await type('13:15');
    await key('Enter');
    await settle();
    return { before, value: await rowValue(2, 'completedAt') };
  });
  await step('datetime:date-only', async () => {
    await cell(3, 'completedAt').click();
    await type('12/6');
    await key('Enter');
    await settle();
    return { value: await rowValue(3, 'completedAt') };
  });
  await step('datetime:calendar-and-timeinput', async () => {
    await cell(4, 'completedAt').dblclick();
    await settle(500);
    const dlg = page.locator('[role="dialog"]').first();
    await shot('datetime-open');
    await dlg.getByRole('button', { name: '2026-06-10' }).click();
    await settle(200);
    const mid = await editorInfo();
    const timeInput = page.getByRole('textbox', { name: '時刻' }).or(page.getByRole('combobox', { name: '時刻' })).first();
    await timeInput.click();
    await page.keyboard.press('Control+a');
    await type('1830');
    await key('Enter');
    await settle();
    return { mid, value: await rowValue(4, 'completedAt') };
  });
  await step('datetime:empty-cell-day', async () => {
    // 空の完了日時(id 7 は空)
    const before = await rowValue(7, 'completedAt');
    await cell(7, 'completedAt').dblclick();
    await settle(500);
    await page.locator('[role="dialog"]').first().getByRole('button', { name: '2026-12-10' }).click();
    await settle(200);
    await key('Enter');
    await settle();
    return { before, value: await rowValue(7, 'completedAt') };
  });
  await step('datetime:timeinput-arrow', async () => {
    await cell(6, 'completedAt').dblclick();
    await settle(500);
    const timeInput = page.getByRole('textbox', { name: '時刻' }).or(page.getByRole('combobox', { name: '時刻' })).first();
    await timeInput.click();
    const before = await timeInput.inputValue();
    await key('ArrowUp');
    const after = await timeInput.inputValue();
    await key('Escape');
    await settle();
    return { before, after, value: await rowValue(6, 'completedAt') };
  });

  // ---- 行ごとのエディタ(記録値) ----
  await step('row-editor:number-out-of-range', async () => {
    await cell(1, 'record').click();
    await type('250');
    await settle(150);
    const info = await editorInfo();
    await key('Enter');
    await settle(300);
    return { info, value: await rowValue(1, 'record'), cls: await cell(1, 'record').getAttribute('class') };
  });
  await step('row-editor:select-level', async () => {
    await cell(2, 'record').click();
    await key('Enter');
    await settle(300);
    const info = await editorInfo();
    await key('ArrowDown');
    await key('Enter');
    await settle();
    return { info, value: await rowValue(2, 'record') };
  });
  await step('row-editor:checkbox-space', async () => {
    const before = await rowValue(3, 'record');
    await cell(3, 'record').click();
    await key(' ');
    await settle();
    const after = await rowValue(3, 'record');
    await key('Enter');
    await settle(200);
    const enterOpens = (await editorInfo()).open;
    await key('Escape');
    return { before, after, enterOpens, html: await cell(3, 'record').innerHTML() };
  });
  await step('row-editor:memo-text', async () => {
    await cell(4, 'record').click();
    await key('F2');
    await settle(150);
    await page.keyboard.press('Control+a');
    await typeJa('配線を確認');
    await key('Enter');
    await settle();
    return { value: await rowValue(4, 'record') };
  });
  await step('row-editor:none-readonly', async () => {
    await cell(5, 'record').click();
    await type('1');
    await settle(150);
    return { open: (await editorInfo()).open, value: await rowValue(5, 'record') };
  });
  await step('row-editor:paste', async () => {
    // 数値の行・select の行・checkbox の行・text の行に貼る(記録値の id 6..9 = measure, level, check, memo)
    await h.setClip('abc\n異常\ntrue\nメモ');
    await cell(6, 'record').click();
    await key('Control+v');
    await settle(400);
    const vals = await h.rowsValue([6, 7, 8, 9], 'record');
    const cls = [];
    for (const id of [6, 7, 8, 9]) cls.push(await cell(id, 'record').getAttribute('class'));
    return { vals, cls };
  });
  await step('row-editor:delete', async () => {
    await cell(6, 'record').click();
    await page.keyboard.down('Shift');
    await cell(9, 'record').click();
    await page.keyboard.up('Shift');
    await key('Delete');
    await settle(300);
    return { vals: await h.rowsValue([6, 7, 8, 9], 'record') };
  });
  await step('ctrl-semicolon', async () => {
    const res = {};
    for (const col of ['workDate', 'completedAt', 'startTime', 'record']) {
      await cell(15, col).click();
      await key('Control+;');
      await settle(200);
      res[col] = await rowValue(15, col);
    }
    return res;
  });
  await step('changes', async () => {
    await shot('v2a-unsaved');
    const c = await changes();
    return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys, Object.fromEntries(r.columnKeys.map((k) => [k, [r.original[k], r.row[k]]]))]) };
  });

  await h.finish('scenario-v2a.json');
})();
