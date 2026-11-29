const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ url: 'http://127.0.0.1:5605/min.html?case=keepgroup', viewport: { width: 1000, height: 500 } });
  const heads = () => page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [role=columnheader]')].map((c) => (c.textContent || '').replace('⋮', '').trim()).join(' | '));
  console.log('closed + grouped:', await heads());
  await shot(page, 'm04-keepgroup', { x: 0, y: 0, width: 800, height: 220 });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
