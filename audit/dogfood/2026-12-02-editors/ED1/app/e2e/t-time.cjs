const { open, shot, cellSel, rowVal, editorState, clickCell } = require('./lib.cjs');
const results = [];
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  results.push(`${ok ? 'OK ' : 'NG '} ${name}: actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}
(async () => {
  const { browser, page, logs } = await open();
  const k = '2026-11-02-E1002'; // 月曜
  console.log('kind', await rowVal(page, k, 'kind'), await rowVal(page, k, 'start'));
  const cases = [
    ['930', '09:30'], ['17:30', '17:30'], ['9', '09:00'], ['1745', '17:45'], ['9.30', '09:30'], ['3pm', '15:00'], ['１７３０', null /* fullwidth - can't start by typing */],
  ];
  for (const [text, exp] of cases) {
    if (exp === null) continue;
    await clickCell(page, k, 'start');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    check(`type ${text}`, await rowVal(page, k, 'start'), exp);
  }
  // Japanese/fullwidth: F2 -> select all -> insert text
  const jp = [['午後3時', '15:00'], ['9時', '09:00'], ['9時半', '09:30'], ['9時30分', '09:30'], ['１７３０', '17:30'], ['午前11時45分', '11:45'], ['午後12時', '12:00'], ['午前0時', '00:00'], ['12am', '00:00'], ['12pm', '12:00'], ['24:00', 'invalid?'], ['0930', '09:30'], ['9:5', '?'], ['930am', '?'], ['9:30 PM', '21:30'], ['21時', '21:00'] ];
  for (const [text, exp] of jp) {
    await clickCell(page, k, 'end');
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(text);
    await page.waitForTimeout(100);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const st = await editorState(page);
    if (st.open) {
      results.push(`-- ${text}: editor still open, msgs=${JSON.stringify(st.msgs)} value=${st.value}`);
      await shot(page, `time-invalid-${Buffer.from(text).toString('hex').slice(0, 12)}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
    }
    check(`F2 ${text}`, await rowVal(page, k, 'end'), exp);
  }
  // Up / Down in editor
  await clickCell(page, k, 'start');
  await page.keyboard.type('930');
  await page.keyboard.press('ArrowUp');
  let st = await editorState(page);
  results.push(`ArrowUp after 930 -> ${st.value}`);
  await page.keyboard.press('ArrowUp');
  st = await editorState(page);
  results.push(`ArrowUp x2 -> ${st.value}`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  st = await editorState(page);
  results.push(`ArrowDown x3 -> ${st.value}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  check('after arrows Enter', await rowVal(page, k, 'start'), '09:15');
  // Arrow on non-step value 09:07
  await clickCell(page, k, 'start');
  await page.keyboard.type('907');
  await page.keyboard.press('ArrowUp');
  st = await editorState(page);
  results.push(`907 ArrowUp -> ${st.value}`);
  await page.keyboard.press('Escape');
  // F2 then ArrowUp on existing value
  await clickCell(page, k, 'start');
  await page.keyboard.press('F2');
  await page.keyboard.press('ArrowUp');
  st = await editorState(page);
  results.push(`F2 then ArrowUp (cur ${await rowVal(page, k, 'start')}) -> ${st.value}`);
  await page.keyboard.press('Escape');
  // Wrap around midnight
  await clickCell(page, k, 'start');
  await page.keyboard.type('2350');
  await page.keyboard.press('ArrowUp');
  st = await editorState(page);
  results.push(`2350 ArrowUp -> ${st.value}`);
  await page.keyboard.press('ArrowUp');
  st = await editorState(page);
  results.push(`2350 ArrowUp x2 -> ${st.value}`);
  await page.keyboard.press('Escape');
  // Empty cell arrow
  const kh = '2026-11-01-E1001'; // 休日 (canEditCell false for start)
  const kEmpty = '2026-11-02-E1003';
  console.log('kEmpty kind', await rowVal(page, kEmpty, 'kind'));
  // unreadable text
  await clickCell(page, k, 'start');
  await page.keyboard.type('abc');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  st = await editorState(page);
  results.push(`abc Enter -> open=${st.open} value=${st.value} msgs=${JSON.stringify(st.msgs)}`);
  await shot(page, 'time-abc-message');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  st = await editorState(page);
  results.push(`abc Tab -> open=${st.open}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('abc not written', await rowVal(page, k, 'start'), '09:15');
  // 25:00
  await clickCell(page, k, 'start');
  await page.keyboard.type('25:00');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  st = await editorState(page);
  results.push(`25:00 Enter -> open=${st.open} msgs=${JSON.stringify(st.msgs)}`);
  await page.keyboard.press('Escape');
  // clear all and Enter -> null
  await clickCell(page, k, 'start');
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  check('cleared -> null', await rowVal(page, k, 'start'), null);
  // Tab commits and moves right
  await clickCell(page, k, 'start');
  await page.keyboard.type('845');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  check('Tab commit', await rowVal(page, k, 'start'), '08:45');
  const active = await page.evaluate(() => document.querySelector('[aria-selected="true"][data-ssg-col-key]')?.getAttribute('data-ssg-col-key'));
  results.push(`after Tab active col: ${active}`);
  // blur by clicking outside -> cancel (doc says フォーカスがグリッドの外へ移ったときは取り消します)
  await clickCell(page, k, 'start');
  await page.keyboard.type('1000');
  await page.mouse.click(600, 30); // header area (outside grid)
  await page.waitForTimeout(200);
  check('outside click cancels', await rowVal(page, k, 'start'), '08:45');
  // click other cell in grid while editing
  await clickCell(page, k, 'start');
  await page.keyboard.type('1015');
  await clickCell(page, k, 'note');
  await page.waitForTimeout(200);
  results.push(`click other cell while editing time -> start=${await rowVal(page, k, 'start')}`);
  // Escape
  await clickCell(page, k, 'start');
  await page.keyboard.type('1100');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  results.push(`Escape -> start=${await rowVal(page, k, 'start')}`);
  // holiday row start: canEditCell false
  await clickCell(page, kh, 'start');
  await page.keyboard.type('900');
  await page.waitForTimeout(100);
  st = await editorState(page);
  results.push(`holiday start typing -> editor open=${st.open} value=${await rowVal(page, kh, 'start')}`);
  await page.keyboard.press('Escape');
  console.log(results.join('\n'));
  console.log('--- logs');
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
