// キーボードだけでページを替える
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

const desc = () => {
  const el = document.activeElement;
  if (!el) return 'null';
  const label = el.getAttribute('aria-label') || '';
  const cls = (el.className && typeof el.className === 'string' ? el.className : '').split(' ').slice(0, 2).join('.');
  const text = (el.textContent || '').trim().slice(0, 20);
  return `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}${label ? ` [${label}]` : ''}${el.getAttribute('aria-current') ? ' (current)' : ''}${el.tagName === 'BUTTON' || el.tagName === 'SELECT' ? ` "${text}"` : ''}${el.disabled ? ' DISABLED' : ''}`;
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);

  const info = () => page.evaluate(() => window.__pg4.main.current.getPageInfo());
  const live = () => page.evaluate(() => [...document.querySelectorAll('.ssg-pager [aria-live]')].map((e) => e.textContent).join(' | '));
  const active = () => page.evaluate(desc);

  // 1) Tab の順
  console.log('== Tab order from body');
  const order = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    order.push(await active());
  }
  console.log(order.map((o, i) => `${i + 1}: ${o}`).join('\n'));

  // 2) 次のページのボタンへ Tab で行き Enter
  await page.evaluate(() => document.activeElement?.blur());
  await page.locator('body').focus();
  let found = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const a = await active();
    if (a.includes('[次のページ]')) {
      found = true;
      break;
    }
  }
  console.log('reached next button:', found, await active());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('after Enter on next:', JSON.stringify(await info()), 'focus:', await active(), 'live:', await live());
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  console.log('after Space on next:', JSON.stringify(await info()), 'focus:', await active(), 'live:', await live());

  // 3) Shift+Tab でページの番号へ
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Shift+Tab');
    console.log('  shift+tab ->', await active());
  }
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('after Enter on page button:', JSON.stringify(await info()), 'focus:', await active(), 'live:', await live());

  // 4) 矢印キーはページ送りの中で動くか
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  console.log('ArrowRight in pager ->', await active(), JSON.stringify(await info()));

  // 5) 表示件数の select
  for (let i = 0; i < 15; i++) {
    const a = await active();
    if (a.startsWith('select')) break;
    await page.keyboard.press('Tab');
  }
  console.log('on select:', await active());
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  console.log('after ArrowDown on select:', JSON.stringify(await info()), 'focus:', await active(), 'live:', await live());
  await page.screenshot({ path: 'shots/03-kbd-after-select.png' });

  // 6) 表へ戻る: Shift+Tab を何回押すか
  let backCount = 0;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Shift+Tab');
    backCount++;
    const a = await active();
    if (a.includes('ssg-shell') || a.includes('社員名簿')) break;
  }
  console.log('shift+tab to grid count:', backCount, await active());
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  const cell = await page.evaluate(() => {
    const h = window.__pg4.main.current;
    return { active: h.getActiveCell?.(), sel: h.getSelection?.() };
  });
  console.log('after ArrowDown in grid:', JSON.stringify(cell), JSON.stringify(await info()));

  // 7) 最後のページの手前で 次のページ を押すとフォーカスはどこへ
  await page.evaluate(() => window.__pg4.main.current.setPage(38));
  await page.waitForTimeout(200);
  await page.locator('.ssg-root').first().locator('.ssg-pager-button--next').focus();
  console.log('focus next on page 39:', await active());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter -> last page:', JSON.stringify(await info()), 'focus:', await active(), 'live:', await live());
  await page.keyboard.press('Tab');
  console.log('then Tab ->', await active());

  // 8) 1 ページ目で 前のページ
  await page.evaluate(() => window.__pg4.main.current.setPage(1));
  await page.waitForTimeout(200);
  await page.locator('.ssg-root').first().locator('.ssg-pager-button--prev').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter prev -> first page:', JSON.stringify(await info()), 'focus:', await active());

  // 9) ページの番号のボタンで遠くへ(番号の並びが変わる)
  await page.evaluate(() => window.__pg4.main.current.setPage(0));
  await page.waitForTimeout(200);
  await page.locator('.ssg-root').first().locator('.ssg-pager-button--page[aria-label="ページ 5"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter on ページ 5:', JSON.stringify(await info()), 'focus:', await active());
  console.log('buttons:', await page.evaluate(() => [...document.querySelectorAll('.ssg-root .ssg-pager-pages > *')].map((e) => e.textContent + (e.getAttribute('aria-current') ? '*' : '')).join(' ')));
  await page.locator('.ssg-root').first().locator('.ssg-pager-button--page[aria-label="ページ 40"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter on ページ 40:', JSON.stringify(await info()), 'focus:', await active());
  console.log('buttons:', await page.evaluate(() => [...document.querySelectorAll('.ssg-root .ssg-pager-pages > *')].map((e) => e.textContent + (e.getAttribute('aria-current') ? '*' : '')).join(' ')));
  await page.screenshot({ path: 'shots/04-kbd-last.png' });

  console.log('pageLog', JSON.stringify(await page.evaluate(() => window.__pg4.pageLog.map((p) => `${p.grid}:${p.info.page}/${p.info.pageSize}`))));
  console.log('LOGS', logs.join('\n'));
  await browser.close();
})();
