const L = require('./lib.cjs');
const motion = process.argv[2] || 'ghost';
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1600, height: 700 } });
  await page.selectOption('[data-testid="drag-motion"]', motion);
  const dump = async (label) => {
    const g = await L.headerInfo(page);
    console.log(label, await L.order(page));
    console.log('   groups:', g.map((x) => `${x.key}[${x.pane}] x=${x.x} w=${x.w} y=${x.y}`).join(' | '));
  };
  await L.pinVia(page, 'contact', '左に固定');
  await dump('担当者を左に固定:');
  // A) 中央の 顧客(会社名だけ)を 金額 の後ろへ
  {
    const g = await L.groupGripOf(page, 'customer', 1);
    const money = await L.groupBox(page, 'money');
    let ind;
    await L.dragFrom(page, g, { x: money.x + money.w - 5, y: g.y + 60 }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `06-${motion}-A`); } });
    await dump('A 中央の顧客→金額の後ろ: ind=' + JSON.stringify(ind));
  }
  // B) 左の 顧客(担当者)を 配送 と 金額 の間へ
  {
    const g = await L.groupGripOf(page, 'customer', 0);
    console.log('   左の顧客の掴み手', JSON.stringify(g));
    const money = await L.groupBox(page, 'money');
    let ind;
    await L.dragFrom(page, g, { x: money.x + 5, y: g.y + 60 }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `06-${motion}-B`); } });
    await dump('B 左の顧客→配送と金額の間: ind=' + JSON.stringify(ind));
    await L.shot(page, `06-${motion}-B-after`);
  }
  // C) 会社名(顧客の中、今は離れている)を 担当者の隣へ
  {
    const g = await L.gripOf(page, 'company');
    const c = await L.headerBox(page, 'contact');
    let ind;
    if (g && c) {
      await L.dragFrom(page, g, { x: c.x + 5, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `06-${motion}-C`); } });
      await dump('C 会社名→担当者の前: ind=' + JSON.stringify(ind));
    } else console.log('C skip', g, c);
  }
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
