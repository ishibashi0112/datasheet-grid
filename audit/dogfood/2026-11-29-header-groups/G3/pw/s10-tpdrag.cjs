const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 1000 } });
  const panelOrder = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] .ssg-chooser-toggle')].map((b) => b.textContent.trim()).join(' '));
  const rowBox = (text) =>
    page.evaluate((text) => {
      const b = [...document.querySelectorAll('[role="dialog"] .ssg-chooser-toggle')].find((e) => e.textContent.trim() === text && !e.getAttribute('data-ssg-tooltip'));
      const row = b.parentElement;
      const r = row.getBoundingClientRect();
      const h = row.querySelector('.ssg-chooser-handle');
      const hr = h ? h.getBoundingClientRect() : null;
      return { x: r.x, y: r.y, w: r.width, h: r.height, hx: hr && hr.x + hr.width / 2, hy: hr && hr.y + hr.height / 2 };
    }, text);
  await L.openToolPanelColumns(page);
  console.log('panel:', await panelOrder());
  const drag = async (label, src, dst, below = true) => {
    const s = await rowBox(src);
    const d = await rowBox(dst);
    await page.mouse.move(s.hx, s.hy);
    await page.mouse.down();
    const ty = below ? d.y + d.h * 0.85 : d.y + d.h * 0.15;
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(s.hx, s.hy + ((ty - s.hy) * i) / 10);
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(200);
    await L.shot(page, '10-' + label);
    await page.mouse.up();
    await page.waitForTimeout(500);
    console.log(label, '=>', await L.order(page));
    console.log('   panel:', await panelOrder());
  };
  await drag('company-after-phone', '会社名', '電話', true);
  await drag('company-into-shipping', '会社名', '配送日', true);
  await drag('memo-into-money', 'メモ', '単価', true);
  await drag('code-into-center', '受注番号', '住所', true);
  // 検索
  await page.fill('[role="dialog"] .ssg-chooser-search-input', '配送');
  await page.waitForTimeout(400);
  console.log('search 配送:', await panelOrder());
  await L.shot(page, '10-search');
  await page.fill('[role="dialog"] .ssg-chooser-search-input', '連絡');
  await page.waitForTimeout(400);
  console.log('search 連絡:', await panelOrder());
  await page.fill('[role="dialog"] .ssg-chooser-search-input', '日');
  await page.waitForTimeout(400);
  console.log('search 日:', await panelOrder());
  // 検索中にグループのチェックを押す
  const g = await page.$$('[role="dialog"] .ssg-chooser-toggle[data-ssg-tooltip]');
  for (const h of g) {
    if ((await h.textContent()).trim() === '配送') {
      await h.click();
      await page.waitForTimeout(400);
    }
  }
  console.log('search 日 + 配送のグループを押す =>', await L.order(page));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
