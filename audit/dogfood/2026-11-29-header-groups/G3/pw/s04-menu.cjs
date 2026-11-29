const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1520, height: 800 } });
  const b = await L.headerBox(page, 'contact');
  await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
  await page.waitForTimeout(200);
  const btn = await page.$('[role="columnheader"][data-ssg-col-key="contact"] button[aria-haspopup="menu"]');
  await btn.click();
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim() + ' | ' + e.getAttribute('role') + ' | disabled=' + e.getAttribute('aria-disabled')));
  console.log(items.join('\n'));
  await L.shot(page, '04-menu');
  // 列の固定にホバー
  const pin = await page.$('[role="menu"] [role^="menuitem"]:has-text("列の固定")');
  await pin.hover();
  await page.waitForTimeout(300);
  const items2 = await page.evaluate(() => [...document.querySelectorAll('[role="menu"]')].map((m) => [...m.querySelectorAll('[role^="menuitem"]')].map((e) => e.textContent.trim()).join(' / ')));
  console.log(items2.join('\n'));
  await L.shot(page, '04-menu-pin');
  await browser.close();
})();
