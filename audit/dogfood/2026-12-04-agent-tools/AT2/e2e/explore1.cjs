const { open, tools, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await sleep(1500);
  const t = await tools(page);
  console.log(JSON.stringify(t, null, 1).slice(0, 6000));
  console.log('count', t.length, t.map((x) => x.name));
  console.log(await shot(page, 'explore1'));
  console.log('LOGS:\n' + logs.join('\n'));
  await browser.close();
})();
