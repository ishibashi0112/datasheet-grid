// <dialog>(showModal)の中のグリッド: 読み込み中・ページ送り・表示件数・ツールチップ・Escape
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';
const desc = () => {
  const el = document.activeElement;
  if (!el) return 'null';
  const label = el.getAttribute('aria-label') || '';
  const inDialog = !!el.closest('dialog');
  return `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}${label ? ` [${label}]` : ''}${inDialog ? ' (in dialog)' : ''}`;
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current);
  // 読み込み中にキーボードでダイアログを開く
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    const d = await page.evaluate(desc);
    if (d.includes('button') && (await page.evaluate(() => document.activeElement.textContent)).includes('ダイアログ')) break;
  }
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('dialog open:', await page.evaluate(() => document.querySelector('dialog').open), 'focus:', await page.evaluate(desc));
  await page.screenshot({ path: 'shots/09-dialog-loading.png' });
  const dlgLoading = await page.evaluate(() => {
    const root = document.querySelector('dialog .ssg-root');
    return { cls: root.className, busy: root.querySelector('[role="grid"]').getAttribute('aria-busy'), pager: root.querySelector('.ssg-pager')?.textContent };
  });
  console.log('dialog loading:', JSON.stringify(dlgLoading));
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/10-dialog-loaded.png' });

  // Tab で dialog の中を回る
  const order = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(desc));
  }
  console.log('Tab order in dialog:\n' + order.map((o, i) => `  ${i + 1}: ${o}`).join('\n'));

  // ダイアログのページ送り: › を押す
  const dpager = page.locator('dialog .ssg-pager');
  await dpager.locator('.ssg-pager-button--next').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('dialog after ›:', JSON.stringify(await page.evaluate(() => window.__pg4.dialog.current.getPageInfo())), 'main:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getPageInfo().page)));

  // 表示件数を 50 に(キーボード)。900px のダイアログでは表示件数が出ないので広げる
  console.log('size select visible at 900px?', await dpager.locator('select').isVisible());
  await page.evaluate(() => (document.querySelector('dialog').style.width = '1240px'));
  await page.waitForTimeout(300);
  console.log('size select visible at 1240px?', await dpager.locator('select').isVisible());
  await dpager.locator('select').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  console.log('dialog after size↓↓:', JSON.stringify(await page.evaluate(() => window.__pg4.dialog.current.getPageInfo())), 'dialog open?', await page.evaluate(() => document.querySelector('dialog').open));
  await page.screenshot({ path: 'shots/11-dialog-size50.png' });

  // ツールチップ: ‹ にマウスを乗せる
  await dpager.locator('.ssg-pager-button--prev').hover();
  await page.waitForTimeout(1200);
  const tip = await page.evaluate(() => {
    const t = [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map((e) => ({ text: e.textContent, inDialog: !!e.closest('dialog'), visible: e.getBoundingClientRect().width > 0 }));
    return t;
  });
  console.log('tooltip on ‹ in dialog:', JSON.stringify(tip));
  await page.screenshot({ path: 'shots/12-dialog-tooltip.png' });

  // 表示件数の select をマウスで開いて選ぶ(ネイティブ)
  await dpager.locator('select').selectOption('10');
  await page.waitForTimeout(300);
  console.log('selectOption 10:', JSON.stringify(await page.evaluate(() => window.__pg4.dialog.current.getPageInfo())));

  // Escape: 表の中で範囲を選んで Esc → 閉じない、もう一度 Esc → 閉じる
  await page.locator('dialog [role="gridcell"]').nth(3).click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  console.log('Esc 1 (range) open?', await page.evaluate(() => document.querySelector('dialog').open));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  console.log('Esc 2 open?', await page.evaluate(() => document.querySelector('dialog').open), 'focus:', await page.evaluate(desc));

  // 開き直したときのページ
  await page.evaluate(() => document.querySelector('dialog').showModal());
  await page.waitForTimeout(300);
  console.log('reopen dialog page:', JSON.stringify(await page.evaluate(() => window.__pg4.dialog.current.getPageInfo())));
  // pager の select にフォーカスして Esc
  await dpager.locator('select').focus();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  console.log('Esc on select -> open?', await page.evaluate(() => document.querySelector('dialog').open));

  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
