const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const tries = ['930', '17:30', '9時', '3pm', '午後3時', '９：３０', '9時半', '1745', '9.30', '12am', '0', '24:00'];
  for (const t of tries) {
    await (await cell(page, 2, 'time')).click();
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const ed = await editorInfo(page);
    const r = await row(page, 2);
    console.log(JSON.stringify(t), '->', JSON.stringify(r.time), ed && ed.tag === 'INPUT' ? '(still editing: ' + ed.value + ')' : '');
    if (ed && ed.tag === 'INPUT') {
      const msg = await page.evaluate(() => [...document.querySelectorAll('[role="alert"],[role="status"],.ssg-tooltip,[class*="message"],[class*="invalid"]')].map((e) => e.className + ':' + e.textContent).join(' | '));
      console.log('   msg:', msg);
      await page.screenshot({ path: `shots/time-invalid-${encodeURIComponent(t)}.png`, clip: { x: 0, y: 150, width: 600, height: 250 } });
      await page.keyboard.press('Escape');
    }
  }
  // ↑ / ↓
  await (await cell(page, 3, 'time')).click();
  const before = (await row(page, 3)).time;
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  const mid = (await editorInfo(page)).value;
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  console.log('up/down', before, '-> editor', mid, '-> committed', (await row(page, 3)).time);
  // invalid with strict? not strict here. type 'abc'
  await (await cell(page, 4, 'time')).click();
  await page.keyboard.type('abc');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const ed = await editorInfo(page);
  console.log('abc ->', (await row(page, 4)).time, ed && ed.tag === 'INPUT' ? 'still editing' : 'closed');
  const all = await page.evaluate(() => document.body.innerText.match(/Enter a[^\n]*/g));
  console.log('message', all);
  await page.screenshot({ path: 'shots/time-abc.png', clip: { x: 0, y: 150, width: 700, height: 300 } });
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
