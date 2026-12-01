// Dark mode (next-themes), 390px width, indentation visuals.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const out = [];
  {
    const { browser, page, logs } = await L.launch({ dsf: 2 });
    await L.openWbs(page);
    await page.evaluate(() => { for (const k of ['T-0002', 'T-0003', 'T-0008']) window.__wbsGrid.setTreeRowOpen(k, true); });
    await page.waitForTimeout(300);
    await page.click('[data-testid=theme-toggle]');
    await page.waitForTimeout(600);
    const colors = await page.evaluate(() => {
      const root = document.querySelector('.ssg-root');
      const cell = document.querySelector('.ssg-body-row[data-row-key="T-0004"] .ssg-tree-cell');
      const tog = document.querySelector('.ssg-tree-toggle');
      const cs = (e) => e && getComputedStyle(e);
      return {
        htmlClass: document.documentElement.className,
        rootClass: root.className,
        cellBg: cs(cell).backgroundColor,
        cellColor: cs(cell).color,
        toggleColor: cs(tog).color,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        unmatchedVar: cs(root).getPropertyValue('--ssg-tree-unmatched-text'),
        indentVar: cs(root).getPropertyValue('--ssg-tree-indent'),
      };
    });
    out.push(`dark: ${JSON.stringify(colors)}`);
    await L.clickCell(page, 'T-0005', 'effort');
    await page.screenshot({ path: 'shots/t9-dark.png', clip: { x: 0, y: 100, width: 1150, height: 420 } });
    // dark + filter (unmatched parents)
    await page.locator('input[placeholder="Filter all columns"]').fill('peer review');
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'shots/t9-dark-filter.png', clip: { x: 0, y: 100, width: 1150, height: 420 } });
    await page.locator('input[placeholder="Filter all columns"]').fill('');
    await page.waitForTimeout(600);
    // column menu in dark
    const h = await page.evaluate(() => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=effort]`).getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; });
    await page.mouse.move(h.x, h.y); await page.waitForTimeout(300);
    const b = await page.evaluate(() => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=effort] .ssg-icon-btn`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(b.x, b.y); await page.waitForTimeout(400);
    await page.screenshot({ path: 'shots/t9-dark-menu.png', clip: { x: 500, y: 100, width: 650, height: 500 } });
    await page.keyboard.press('Escape');
    // SSR in dark: reload -> first frame should be dark already (theme="class")
    await page.reload({ waitUntil: 'commit' });
    await page.waitForSelector('.ssg-body-row');
    const firstBg = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-body-row .ssg-row-header-cell')).backgroundColor);
    out.push(`dark after reload, first paint row header bg: ${firstBg}`);
    await page.waitForSelector('.ssg-tree-cell');
    await page.waitForTimeout(500);
    out.push('dark console: ' + (logs.join(' / ') || '(none)'));
    // back to light for following tests
    await page.click('[data-testid=theme-toggle]');
    await page.waitForTimeout(300);
    await browser.close();
  }
  {
    // 390px phone
    const { browser, page, logs } = await L.launch({ viewport: { width: 390, height: 844 }, dsf: 2, context: { hasTouch: true, isMobile: true } });
    await L.openWbs(page);
    await page.evaluate(() => window.__wbsGrid.expandAllTreeRows());
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.ssg-body-row[data-ssg-tree-level="3"] .ssg-tree-cell')].slice(0, 3);
      return rows.map((c) => {
        const content = c.lastElementChild;
        const cb = c.getBoundingClientRect();
        const tb = content.getBoundingClientRect();
        return { cellW: cb.width, contentX: tb.x - cb.x, contentW: tb.width, scrollW: content.scrollWidth, text: content.textContent };
      });
    });
    out.push(`390px deep rows: ${JSON.stringify(info)}`);
    const vw = await page.evaluate(() => ({ docW: document.documentElement.scrollWidth, winW: window.innerWidth, gridW: document.querySelector('.ssg-root').getBoundingClientRect().width, leftPaneW: document.querySelector('[role=columnheader][data-ssg-col-key=name]').getBoundingClientRect().width }));
    out.push(`390px layout: ${JSON.stringify(vw)}`);
    await page.screenshot({ path: 'shots/t9-390.png' });
    // tap a toggle
    const tg = await page.evaluate(() => { const b = document.querySelector('.ssg-body-row[data-row-key="T-0002"] .ssg-tree-toggle').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; });
    await page.touchscreen.tap(tg.x, tg.y);
    await page.waitForTimeout(500);
    const ex = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="T-0002"]').getAttribute('aria-expanded'));
    out.push(`390px tap toggle (size ${tg.w}x${tg.h}): T-0002 aria-expanded=${ex}`);
    await page.screenshot({ path: 'shots/t9-390-tap.png' });
    // Autosize Task column -> deep names fit?
    await page.evaluate(() => window.__wbsGrid.expandAllTreeRows());
    await page.waitForTimeout(300);
    out.push('390 console: ' + (logs.join(' / ') || '(none)'));
    await browser.close();
  }
  {
    // autosize column with deep rows (desktop)
    const { browser, page, logs } = await L.launch();
    await L.openWbs(page);
    await page.evaluate(() => window.__wbsGrid.expandAllTreeRows());
    await page.waitForTimeout(400);
    // make one deep row's name long
    await page.evaluate(() => window.__wbsGrid.autoSizeColumns?.(['name']));
    await page.waitForTimeout(500);
    const w = await page.evaluate(() => document.querySelector('[role=columnheader][data-ssg-col-key=name]').getBoundingClientRect().width);
    const trunc = await page.evaluate(() => [...document.querySelectorAll('.ssg-tree-cell')].filter((c) => { const t = c.lastElementChild; return t && t.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.5; }).map((c) => c.textContent));
    out.push(`autosize name: width=${w}; truncated visible cells=${trunc.length} ${trunc.slice(0, 3).join(' | ')}`);
    await page.screenshot({ path: 'shots/t9-autosize.png', clip: { x: 0, y: 140, width: 700, height: 500 } });
    out.push('autosize console: ' + (logs.join(' / ') || '(none)'));
    await browser.close();
  }
  console.log(out.join('\n'));
})().catch((e) => { console.error(e); process.exit(1); });
