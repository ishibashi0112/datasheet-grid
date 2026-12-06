const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  // 1) 端のページへ移るとフォーカスが body へ
  await page.goto('http://localhost:5684/min-pager.html');
  await page.waitForSelector('.ssg-pager-button--page');
  await page.locator('.ssg-pager-button--page[aria-label="ページ 2"]').click();
  await page.locator('.ssg-pager-button--prev').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('1) ‹ on page 2 -> focus:', await page.evaluate(() => document.activeElement.tagName + ' ' + document.activeElement.className));
  // 2) 幅 1000 と 1001 で表示件数が出るか
  for (const w of [1001, 1000, 900]) {
    await page.goto(`http://localhost:5684/min-pager.html?w=${w}`);
    await page.waitForSelector('.ssg-pager');
    console.log(`2) width ${w}: 表示件数 visible =`, await page.locator('.ssg-pager-size-select').isVisible(), '/ page numbers visible =', await page.locator('.ssg-pager-button--page').first().isVisible(), '/ status =', await page.locator('.ssg-pager-status').textContent());
  }
  await page.goto('http://localhost:5684/min-pager.html?w=900');
  await page.waitForSelector('.ssg-pager');
  await page.screenshot({ path: 'shots/40-min-900.png', clip: { x: 0, y: 350, width: 920, height: 60 } });
  // 3) 読み込み中の文字のコントラスト
  await page.goto('http://localhost:5684/min-pager.html?loading=1');
  await page.waitForSelector('.ssg-bar-chip--loading');
  const c = await page.evaluate(() => {
    const el = document.querySelector('.ssg-bar-chip--loading');
    let bgEl = el; let bg = 'rgba(0, 0, 0, 0)';
    while (bgEl && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
    return { text: el.textContent, color: getComputedStyle(el).color, bg, pagerRange: document.querySelector('.ssg-pager-range').textContent, topChip: document.querySelector('.ssg-bar--top .ssg-bar-chip, .ssg-bar-chip')?.textContent };
  });
  console.log('3) loading chip:', JSON.stringify(c));
  await page.screenshot({ path: 'shots/41-min-loading-bar.png', clip: { x: 0, y: 350, width: 1220, height: 60 } });
  await browser.close();
})();
