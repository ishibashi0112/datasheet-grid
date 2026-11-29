const L = require('./lib.cjs');
const motion = process.argv[2] || 'ghost';
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  await page.selectOption('[data-testid="drag-motion"]', motion);
  const dump = async (label) => {
    console.log(label, await L.order(page));
    console.log('   groups:', (await L.headerInfo(page)).map((x) => `${x.key}[${x.pane}]:${x.x}-${x.x + x.w}`).join(' '));
  };
  // 電話(連絡先の中)を左のペイン(受注番号の右)へドラッグ = 固定
  const g = await L.gripOf(page, 'phone');
  const code = await L.headerBox(page, 'code');
  let ind;
  await L.dragFrom(page, g, { x: code.x + code.w - 8, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `26-${motion}-drag-to-left`); } });
  await dump('電話を左のペインへドラッグ: ind=' + JSON.stringify(ind));
  await L.shot(page, `26-${motion}-pinned`);
  await L.pinVia(page, 'phone', '固定しない');
  await dump('列メニューで固定を外す:');
  await L.shot(page, `26-${motion}-unpinned`);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
