// 閉じた木の中・たたんだグループの中の変更へ ▼ で回る
const { chromium } = require('playwright');
const { sleep, attachLogs } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  for (const view of ['tree', 'group']) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, reducedMotion: 'reduce' });
    const logs = [];
    attachLogs(page, logs);
    await page.goto(`http://localhost:5676/?view=${view}&diff=1&deco=1`);
    await page.waitForSelector('.ssg-body-row');
    await sleep(1000);
    if (view === 'group') {
      // 関東をたたむ
      await page.evaluate(() => window.__rd6.handles.group.current.collapseAllGroups?.());
      await sleep(300);
    }
    const seq = [];
    for (let i = 0; i < 4; i += 1) {
      const ret = await page.evaluate((n) => window.__rd6.handles[n].current.goToNextChange(), view);
      await sleep(300);
      seq.push(await page.evaluate((n) => {
        const g = window.__rd6.handles[n].current;
        const ac = g.getActiveCell();
        const target = [...document.querySelectorAll('.ssg-body-row--change-target')].map((r) => r.getAttribute('data-row-key'));
        const activeEl = document.querySelector('.ssg-active-cell, [data-ssg-active-cell]');
        const keys = [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => r.getAttribute('data-row-key'));
        return { ac, target: [...new Set(target)], visibleRows: keys.length, bar: document.querySelector('.ssg-bar--bottom').innerText.split('\n').slice(-4).join(' ') };
      }, view));
      seq[seq.length - 1].ret = ret;
    }
    console.log(view, JSON.stringify(seq), JSON.stringify(logs.filter((l) => l.type !== 'warning' || !l.text.includes('showRemoved'))));
    await page.close();
  }
  await browser.close();
})();
