const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  const exp = async (label) => {
    const r = await page.evaluate(() => {
      const csv = window.__grid.exportCsv({ includeColumnGroups: true });
      const data = window.__grid.getExportData({ includeColumnGroups: true });
      return { csv: csv.split('\r\n').slice(0, 5).join('\n'), lines: csv.split('\r\n').length, groups: JSON.stringify(data.columnGroups), cols: data.columns?.map((c) => c.key || c.title).join(',') };
    });
    console.log(`--- ${label} (行 ${r.lines})\n${r.csv}\n   groups: ${r.groups}\n   cols: ${r.cols}`);
  };
  await exp('標準');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  await exp('配送を閉じる');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await L.pinVia(page, 'contact', '左に固定');
  await exp('担当者を左に固定');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
