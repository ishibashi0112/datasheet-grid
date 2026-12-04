const { open, call, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?wrap=1&confirm=0');
  await sleep(800);
  console.log('wrapper (no forwardRef) get_view', J(await call(page, 'orders_get_view', {})));
  console.log('handle', await page.evaluate(() => String(window.__app.grid())));
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).map((l) => l.split('\n')[0]).join('\n').slice(0, 1500));
  await browser.close();
})();
