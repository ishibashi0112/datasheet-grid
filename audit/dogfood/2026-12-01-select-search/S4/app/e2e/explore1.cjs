const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await clickCell(page, 'IN-00003', 'equipmentId');
  await page.keyboard.type('P-01', { delay: 80 });
  await page.waitForTimeout(400);
  await shot(page, '01-type-P-01');
  const dom = await page.evaluate(() => {
    const input = document.querySelector('[role="combobox"]');
    const lb = document.querySelector('[role="listbox"]');
    const opts = [...document.querySelectorAll('[role="option"]')];
    return {
      active: document.activeElement?.outerHTML.slice(0, 600),
      input: input ? [...input.attributes].map(a => `${a.name}=${a.value}`) : null,
      listbox: lb ? [...lb.attributes].map(a => `${a.name}=${a.value}`) : null,
      listboxParent: lb?.parentElement?.outerHTML.slice(0, 300),
      opts: opts.slice(0, 4).map(o => o.outerHTML.slice(0, 500)),
      nOpts: opts.length,
    };
  });
  console.log(JSON.stringify(dom, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
