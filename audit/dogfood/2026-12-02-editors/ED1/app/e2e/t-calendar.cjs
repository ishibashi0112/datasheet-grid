const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const k = '2026-11-01-E1002';
  const cal = () => page.evaluate(() => {
    const d = document.querySelector('[role="dialog"][aria-label*="カレンダー"]');
    if (!d) return null;
    const title = d.querySelector('.ssg-dp-nav-title')?.textContent;
    const sel = [...d.querySelectorAll('[aria-pressed="true"]')].map((b) => b.getAttribute('aria-label'));
    const input = document.querySelector('.ssg-cell-editor input');
    const time = d.querySelector('input');
    return { title, sel, inputVal: input && input.value, timeInput: time ? time.value : undefined, notice: d.querySelector('.ssg-date-editor-notice')?.textContent };
  });
  // date: click day
  await clickCell(page, k, 'day');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  out.push('open: ' + JSON.stringify(await cal()));
  await page.click('[role="dialog"] button[aria-label="2026-11-20"]');
  await page.waitForTimeout(200);
  out.push('click 20 -> day=' + JSON.stringify(await rowVal(page, k, 'day')) + ' open=' + (await editorState(page)).open);
  // nav
  await clickCell(page, k, 'day');
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  await page.click('[role="dialog"] button[aria-label="次へ"]');
  out.push('next: ' + JSON.stringify(await cal()));
  await page.click('[role="dialog"] button[aria-label="次へ"]');
  out.push('next2: ' + JSON.stringify(await cal()));
  await page.click('[role="dialog"] button[aria-label="前へ"]');
  out.push('prev: ' + JSON.stringify(await cal()) + ' editorOpen=' + (await editorState(page)).open);
  await page.click('[role="dialog"] .ssg-dp-nav-title');
  await page.waitForTimeout(150);
  await shot(page, 'cal-months');
  out.push('title click: ' + JSON.stringify(await cal()));
  await page.click('[role="dialog"] .ssg-dp-nav-title');
  await page.waitForTimeout(150);
  await shot(page, 'cal-years');
  out.push('title click 2: ' + JSON.stringify(await cal()));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out.push('Esc in year view -> open=' + (await editorState(page)).open + ' day=' + JSON.stringify(await rowVal(page, k, 'day')));
  if ((await editorState(page)).open) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); out.push('Esc2 -> open=' + (await editorState(page)).open); }
  // month select flow: open, title, choose month, choose day
  await clickCell(page, k, 'day');
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  await page.click('[role="dialog"] .ssg-dp-nav-title');
  await page.waitForTimeout(150);
  const monthBtns = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] button')].map((b) => `${b.className}|${b.getAttribute('aria-label')}|${b.textContent}`).slice(0, 20));
  out.push('month view buttons: ' + JSON.stringify(monthBtns));
  await page.locator('[role="dialog"] button', { hasText: /^2月$/ }).first().click().catch((e) => out.push('no 2月 button: ' + e.message.slice(0, 80)));
  await page.waitForTimeout(150);
  out.push('after month pick: ' + JSON.stringify(await cal()));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  // 今日
  await clickCell(page, k, 'day');
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] button', { hasText: '今日' }).click();
  await page.waitForTimeout(200);
  out.push('今日 -> day=' + JSON.stringify(await rowVal(page, k, 'day')) + ' open=' + (await editorState(page)).open);
  // クリア
  await clickCell(page, k, 'day');
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] button', { hasText: 'クリア' }).click();
  await page.waitForTimeout(200);
  out.push('クリア -> day=' + JSON.stringify(await rowVal(page, k, 'day')) + ' open=' + (await editorState(page)).open);
  // type 12/24 -> calendar moves
  await clickCell(page, k, 'day');
  await page.keyboard.type('12/24');
  await page.waitForTimeout(300);
  out.push('typed 12/24: ' + JSON.stringify(await cal()));
  await shot(page, 'cal-typed-1224');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  out.push('ArrowUp: ' + JSON.stringify(await cal()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('Enter -> day=' + JSON.stringify(await rowVal(page, k, 'day')));
  // various date texts
  for (const t of ['1205', '2026/12/5', '20261205', '2026-12-05', '2/30', '13/1', '12/5/2026', '2027/1/31']) {
    await clickCell(page, k, 'day');
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const st = await editorState(page);
    out.push(`date "${t}" -> ${JSON.stringify(await rowVal(page, k, 'day'))} open=${st.open} ${JSON.stringify(st.msgs)}`);
    if (st.open) await page.keyboard.press('Escape');
  }
  // F2 + insertText 2026年12月5日
  await clickCell(page, k, 'day');
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText('2026年12月7日');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('date 2026年12月7日 -> ' + JSON.stringify(await rowVal(page, k, 'day')));
  // unreadable in calendar
  await clickCell(page, k, 'day');
  await page.keyboard.type('xx');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('xx: ' + JSON.stringify(await cal()));
  await shot(page, 'cal-unreadable');
  await page.keyboard.press('Escape');

  // ---- datetime
  const show = async (label) => out.push(label + ': ' + JSON.stringify(await cal()) + ' val=' + JSON.stringify(await rowVal(page, k, 'approvedAt')));
  await clickCell(page, k, 'approvedAt');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await show('dt open');
  await shot(page, 'dt-open');
  await page.click('[role="dialog"] button[aria-label="2026-12-10"]');
  await page.waitForTimeout(200);
  await show('dt click 10');
  const tin = page.locator('[role="dialog"] input');
  out.push('time input count=' + await tin.count() + ' label=' + await tin.first().getAttribute('aria-label').catch(() => null));
  await tin.first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('1345');
  await page.waitForTimeout(100);
  await show('dt typed 1345 in time input');
  await page.keyboard.press('ArrowUp');
  await show('dt time ArrowUp');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('dt Enter -> ' + JSON.stringify(await rowVal(page, k, 'approvedAt')) + ' open=' + (await editorState(page)).open);
  // date only -> defaultTime
  await clickCell(page, k, 'approvedAt');
  await page.keyboard.type('12/5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('dt "12/5" -> ' + JSON.stringify(await rowVal(page, k, 'approvedAt')));
  // time only -> cell date
  await clickCell(page, k, 'approvedAt');
  await page.keyboard.type('13:15');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('dt "13:15" -> ' + JSON.stringify(await rowVal(page, k, 'approvedAt')));
  // ArrowUp in cell input = 1 day
  await clickCell(page, k, 'approvedAt');
  await page.keyboard.press('F2');
  await page.keyboard.press('ArrowUp');
  await show('dt F2 ArrowUp');
  await page.keyboard.press('Escape');
  // empty datetime click day -> defaultTime
  const k3 = '2026-11-01-E1003';
  await clickCell(page, k3, 'approvedAt');
  out.push('k3 approvedAt=' + JSON.stringify(await rowVal(page, k3, 'approvedAt')));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('k3 open: ' + JSON.stringify(await cal()));
  await page.click('[role="dialog"] button[aria-label="2026-12-03"]');
  await page.waitForTimeout(150);
  out.push('k3 click 3: ' + JSON.stringify(await cal()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  out.push('k3 Enter -> ' + JSON.stringify(await rowVal(page, k3, 'approvedAt')));
  // click day, then click outside -> commit?
  await clickCell(page, k3, 'approvedAt');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.click('[role="dialog"] button[aria-label="2026-12-04"]');
  await page.waitForTimeout(100);
  await page.mouse.click(600, 30);
  await page.waitForTimeout(200);
  out.push('k3 click 4 then blur -> ' + JSON.stringify(await rowVal(page, k3, 'approvedAt')));
  // 今日 in datetime
  await clickCell(page, k3, 'approvedAt');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] button', { hasText: '今日' }).click();
  await page.waitForTimeout(200);
  await show('dt 今日 (k)');
  out.push('k3 after 今日: ' + JSON.stringify(await rowVal(page, k3, 'approvedAt')) + ' open=' + (await editorState(page)).open);
  if ((await editorState(page)).open) { await page.keyboard.press('Enter'); await page.waitForTimeout(150); out.push('k3 Enter -> ' + JSON.stringify(await rowVal(page, k3, 'approvedAt'))); }
  // Tab from time input
  await clickCell(page, k3, 'approvedAt');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] input').first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('8:05');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  out.push('time input Tab -> ' + JSON.stringify(await rowVal(page, k3, 'approvedAt')) + ' open=' + (await editorState(page)).open);
  // Escape from time input
  await clickCell(page, k3, 'approvedAt');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] input').first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('11:11');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out.push('time input Escape -> ' + JSON.stringify(await rowVal(page, k3, 'approvedAt')) + ' open=' + (await editorState(page)).open);
  // invalid in time input
  await clickCell(page, k3, 'approvedAt');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] input').first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('99:99');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await show('time input invalid');
  await shot(page, 'dt-time-invalid');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  out.push('after esc open=' + (await editorState(page)).open);
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
