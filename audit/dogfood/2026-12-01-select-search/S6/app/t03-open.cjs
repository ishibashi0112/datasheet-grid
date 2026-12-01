const { open, shot, cellLocator } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cell = await cellLocator(page, 'r1', 'partCode');
  await cell.click();
  await page.keyboard.type('m8', { delay: 80 });
  await page.waitForTimeout(400);
  console.log(await shot(page, '03-open-typed'));
  const info = await page.evaluate(() => {
    const input = document.querySelector('[role=combobox]');
    const lb = document.querySelector('[role=listbox]');
    return {
      input: input ? [...input.attributes].map(a => a.name + '=' + a.value).join(' ') + ' value=' + input.value : null,
      listbox: lb ? [...lb.attributes].map(a => a.name + '=' + a.value).join(' ') : null,
      options: lb ? [...lb.querySelectorAll('[role=option]')].slice(0, 4).map(o => o.outerHTML.slice(0, 500)) : null,
      optionCount: lb ? lb.querySelectorAll('[role=option]').length : 0,
      lbParent: lb ? lb.parentElement.outerHTML.slice(0, 300) : null,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  console.log(await shot(page, '03-open-down2'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log(await shot(page, '03-after-enter'));
  const row = await page.evaluate(() => window.__rows.find(r => r.id === 'r1'));
  console.log(JSON.stringify(row), 'rowsChanges', await page.evaluate(() => window.__rowsChanges), 'fillRow', await page.evaluate(() => window.__fillRowCalls));
  console.log(logs.join('\n'));
  await browser.close();
})();
