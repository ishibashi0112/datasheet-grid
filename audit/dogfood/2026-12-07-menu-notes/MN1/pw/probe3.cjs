const { open, rightClick, menuItems } = require('./common.cjs');
const G = '[aria-label="発注先"]';
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.getByRole('button', { name: '発注先', exact: true }).click();
  await page.waitForSelector(`${G} [data-row-key="sup-1"]`, { timeout: 5000 });
  await page.waitForTimeout(800);
  const dump = async (tag) => console.log(tag, await page.evaluate((G) => ({ n: document.querySelectorAll(G).length, rows: [...document.querySelectorAll(`${G} [data-row-key]`)].map((r) => r.getAttribute('data-row-key')).join(','), modal: !!document.querySelector('.mantine-Modal-content'), html: document.querySelector('.mantine-Modal-body')?.innerHTML.slice(0, 300) }), G));
  await dump('前');
  await rightClick(page, 'sup-2', 'contact', G);
  await dump('メニュー');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await dump('Esc 100ms');
  await page.waitForTimeout(1000);
  await dump('Esc 1100ms');
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
