// 新しいエディタと serverSide / ツリー / グループ / ラベル行
const { start, BASE } = require('./v2common.cjs');

(async () => {
  const h = await start('v2c');
  const { page, step, shot, key, type, typeJa, settle, cell, changes, editorInfo, rowValue, rowsValue, setClip, dragFill, snapshot } = h;
  const options = () =>
    page.locator('[role="listbox"] [role="option"]').evaluateAll((os) => os.map((o) => `${o.innerText.replace(/\s+/g, ' ').trim()}${o.getAttribute('aria-selected') === 'true' ? '[x]' : ''}`));
  const cellText = async (r, c) => (await cell(r, c).innerText()).replace(/\s+/g, ' ').trim();

  // ===== serverSide =====
  await page.goto(`${BASE}/#v2-ssrm`);
  await page.waitForSelector('.ssg-body-row[data-row-key="1"]');
  await settle(900);
  await step('ssrm:initial', async () => {
    await shot('ssrm-v2-initial');
    const out = {};
    for (const id of [1, 2, 3]) out[id] = { tags: await cellText(id, 'tags'), start: await cellText(id, 'startTime'), done: await cellText(id, 'completedAt'), rec: await cellText(id, 'record') };
    return out;
  });
  await step('ssrm:time-edit', async () => {
    await cell(1, 'startTime').click();
    await type('745');
    await key('Enter');
    await settle(600);
    return { text: await cellText(1, 'startTime') };
  });
  await step('ssrm:datetime-edit', async () => {
    await cell(2, 'completedAt').click();
    await type('12/24 18:00');
    await key('Enter');
    await settle(600);
    return { text: await cellText(2, 'completedAt') };
  });
  await step('ssrm:calendar-click', async () => {
    await cell(3, 'workDate').dblclick();
    await settle(500);
    const dlg = page.locator('[role="dialog"]').first();
    const label = await dlg.getAttribute('aria-label');
    const btns = await dlg.locator('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')).filter((x) => /^\d{4}-/.test(x || '')));
    await dlg.getByRole('button', { name: btns[10] }).click();
    await settle(600);
    return { label, clicked: btns[10], text: await cellText(3, 'workDate') };
  });
  await step('ssrm:multiselect-edit', async () => {
    await cell(4, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle(700);
    return { text: await cellText(4, 'tags') };
  });
  await step('ssrm:multiselect-unchanged', async () => {
    await cell(5, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('Enter');
    await settle(500);
    return { text: await cellText(5, 'tags') };
  });
  await step('ssrm:row-editor-checkbox', async () => {
    // 記録値: id 3 は check の行
    await cell(3, 'record').click();
    await key(' ');
    await settle(600);
    return { html: await cell(3, 'record').innerHTML() };
  });
  await step('ssrm:paste-tags-and-time', async () => {
    await setClip('9:30:00\t緊急、夜間\n9:30 PM\t高所');
    await cell(6, 'startTime').click();
    await key('Control+v');
    await settle(800);
    return { r6: [await cellText(6, 'startTime'), await cellText(6, 'tags')], r7: [await cellText(7, 'startTime'), await cellText(7, 'tags')] };
  });
  await step('ssrm:fail-rollback', async () => {
    const before = await cellText(8, 'tags');
    await page.evaluate(() => (window.__server.failNextSave = true));
    await cell(8, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle(150);
    const optimistic = await cellText(8, 'tags');
    await settle(900);
    await shot('ssrm-v2-fail');
    return { before, optimistic, after: await cellText(8, 'tags'), bar: (await page.locator('.ssg-bar--bottom, [class*="write-error"], [role="alert"]').allInnerTexts()).join(' | ') };
  });
  await step('ssrm:set-filter-tags', async () => {
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { tags: { kind: 'set', values: ['night'] } } } }));
    await settle(1200);
    const ids = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 5).map((r) => r.getAttribute('data-row-key')));
    const texts = [];
    for (const id of ids.slice(0, 4)) texts.push(await cellText(id, 'tags'));
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
    await settle(800);
    return { ids, texts };
  });

  // ===== ツリー =====
  await page.goto(`${BASE}/#v2-tree`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);
  await page.locator('.ssg-body-row[data-row-key="site-0-b0"] .ssg-tree-toggle').first().click();
  await settle(400);
  await step('tree:time-list', async () => {
    await cell('site-0-b0-e0', 'startTime').dblclick();
    await settle(400);
    const info = await editorInfo();
    const opts = await options();
    await shot('tree-time-list');
    await key('ArrowDown');
    await key('ArrowDown');
    await key('Enter');
    await settle();
    const v1 = await rowValue('site-0-b0-e0', 'startTime');
    await cell('site-0-b0-e1', 'startTime').dblclick();
    await settle(400);
    await page.locator('[role="listbox"] [role="option"]').filter({ hasText: '13:30' }).first().click();
    await settle();
    return { info: info.dialogs, sample: opts.slice(0, 6), count: opts.length, v1, v2: await rowValue('site-0-b0-e1', 'startTime') };
  });
  await step('tree:multiselect', async () => {
    await cell('site-0-b0-e2', 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle();
    return { value: await rowValue('site-0-b0-e2', 'tags'), changes: (await changes()).rows.map((r) => [r.rowKey, r.columnKeys]) };
  });
  await step('tree:fill-arrays', async () => {
    await cell('site-0-b0-e2', 'tags').click();
    await dragFill(cell('site-0-b0-e3', 'tags'));
    const vals = await rowsValue(['site-0-b0-e2', 'site-0-b0-e3'], 'tags');
    const shared = await page.evaluate(() => window.__rows.find((r) => r.id === 'site-0-b0-e2').tags === window.__rows.find((r) => r.id === 'site-0-b0-e3').tags);
    return { vals, shared, parentTags: await rowValue('site-0-b1', 'tags') };
  });
  await step('tree:aggregate-and-parent-multiselect', async () => {
    // 親の行(子を持つ)のタグも編集できるか(集計の列ではない)
    await cell('site-0-b0', 'tags').click();
    await key('Enter');
    await settle(300);
    const open = (await editorInfo()).open;
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle();
    return { open, value: await rowValue('site-0-b0', 'tags') };
  });
  await step('tree:find-chips', async () => {
    await cell('site-0', 'name').click();
    await key('Control+f');
    await settle(200);
    await typeJa('高所');
    await settle(800);
    const marks = await page.locator('mark.ssg-find-mark').count();
    const bar = (await page.locator('.ssg-find-bar').innerText()).replace(/\s+/g, ' ');
    await key('Enter');
    await settle(500);
    await shot('tree-find');
    await key('Escape');
    return { marks, bar };
  });
  await step('tree:calendar', async () => {
    await cell('site-0-b0-e0', 'inspectedOn').click();
    await type('4/1');
    await key('Enter');
    await settle();
    return { value: await rowValue('site-0-b0-e0', 'inspectedOn') };
  });

  // ===== グループ(拠点 × 区分) =====
  await page.goto(`${BASE}/#v2-group`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);
  await step('group:edit-leaf-new-editors', async () => {
    const ids = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((r) => r.getAttribute('data-row-key')).filter((k) => /^\d+$/.test(k)).slice(0, 3));
    const id = ids[0];
    await cell(id, 'startTime').click();
    await type('630');
    await key('Enter');
    await settle();
    await cell(id, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle();
    await cell(id, 'workDate').click();
    await type('1/5');
    await key('Enter');
    await settle();
    await shot('group-v2-edited');
    return { id, row: await page.evaluate((id) => { const r = window.__rows.find((x) => String(x.id) === id); return { startTime: r.startTime, tags: r.tags, workDate: r.workDate }; }, id) };
  });
  await step('group:find-chips', async () => {
    await page.locator('.ssg-body-cell').nth(5).click();
    await key('Control+f');
    await settle(200);
    await typeJa('夜間');
    await settle(800);
    const marks = await page.locator('mark.ssg-find-mark').count();
    const bar = (await page.locator('.ssg-find-bar').innerText()).replace(/\s+/g, ' ');
    await key('Escape');
    return { marks, bar };
  });

  // ===== ラベル行 =====
  await page.goto(`${BASE}/#v2-label`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);
  await step('label:multi-search', async () => {
    await cell('step-0-0', 'tags').click();
    await key('Enter');
    await settle(300);
    const info0 = await editorInfo();
    await typeJa('夜');
    await settle(300);
    const filtered = await options();
    await key(' '); // 打った直後の Space は文字
    await settle(150);
    const afterSpace = { input: (await editorInfo()).inputs.map((i) => i.value), opts: await options() };
    await key('Backspace');
    await key('ArrowDown');
    await key(' ');
    await settle(150);
    const toggled = await options();
    await shot('label-ms-search');
    await key('Enter');
    await settle();
    return { info0: info0.inputs, filtered, afterSpace, toggled, value: await rowValue('step-0-0', 'tags') };
  });
  await step('label:multi-type-to-open', async () => {
    await cell('step-0-1', 'tags').click();
    await type('k');
    await settle(300);
    const info = await editorInfo();
    const opts = await options();
    await key('Escape');
    return { inputs: info.inputs, opts };
  });
  await step('label:paste-across-labels', async () => {
    await setClip('緊急\n夜間、屋外\n高所');
    await cell('step-0-5', 'tags').click();
    await key('Control+v');
    await settle(400);
    return { vals: await rowsValue(['step-0-5', 'step-1-0', 'step-1-1'], 'tags') };
  });
  await step('label:fill-across-label', async () => {
    await cell('step-0-4', 'startTime').click();
    await page.keyboard.down('Shift');
    await cell('step-0-5', 'startTime').click();
    await page.keyboard.up('Shift');
    await dragFill(cell('step-1-1', 'startTime'));
    return { vals: await rowsValue(['step-0-4', 'step-0-5', 'step-1-0', 'step-1-1'], 'startTime') };
  });
  await step('label:changes', async () => {
    const c = await changes();
    return c.rows.map((r) => [r.rowKey, r.columnKeys, r.columnKeys.map((k) => [r.original[k], r.row[k]])]);
  });

  await h.finish('scenario-v2c.json');
})();
