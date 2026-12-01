const { open, shot, clickCell, sleep, listState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('C-00', { delay: 80 });
  await sleep(300);
  console.log(JSON.stringify(await listState(page), null, 1));
  const html = await page.evaluate(() => {
    const lb = document.querySelector('[role="listbox"]');
    const ed = document.querySelector('.ssg-cell-editor');
    return { list: lb?.parentElement?.outerHTML.slice(0, 3000), editor: ed?.outerHTML.slice(0, 1500), listParent: lb?.parentElement?.parentElement?.tagName + ' ' + lb?.parentElement?.parentElement?.className };
  });
  console.log(html.editor); console.log('---'); console.log(html.list); console.log(html.listParent);
  await shot(page, '01-typing-code');
  console.log(logs.join('\n'));
  await browser.close();
})();
