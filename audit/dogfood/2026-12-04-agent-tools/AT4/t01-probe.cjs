const { open, save } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForTimeout(1500);
  const info = await page.evaluate(async () => {
    const mc = document.modelContext;
    let tools = null;
    if (mc && mc.getTools) tools = (await mc.getTools()).map((t) => ({ name: t.name, annotations: t.annotations }));
    return {
      mc: typeof mc,
      protoKeys: mc ? Object.getOwnPropertyNames(Object.getPrototypeOf(mc)) : null,
      tools,
      registered: window.__registered,
      defs: window.__assistant?.definitions.map((d) => d.name + ':' + d.source),
      collisions: window.__assistant?.collisions,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await page.screenshot({ path: __dirname + '/shots/01-home.png' });
  console.log(JSON.stringify(logs, null, 1));
  await browser.close();
})();
