const L = require('./lib.cjs');
const motion = process.argv[2] || 'ghost';
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1520, height: 800 } });
  await page.selectOption('[data-testid="drag-motion"]', motion);
  await page.waitForTimeout(300);
  const reload = async () => { await page.reload(); await page.waitForSelector('.ssg-root'); await L.waitLoaded(page); await page.selectOption('[data-testid="drag-motion"]', motion); await page.waitForTimeout(300); };
  console.log('初期:', await L.order(page));

  // 1) 担当者(連絡先の中)を住所の右(配送の中)へ
  {
    const g = await L.gripOf(page, 'contact');
    const addr = await L.headerBox(page, 'address');
    let ind;
    await L.dragFrom(page, g, { x: addr.x + addr.w * 0.8, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `03-${motion}-1-contact-to-address`); } });
    console.log('1 担当者→住所の右: indicator', JSON.stringify(ind), '=>', await L.order(page));
  }
  await reload();
  // 2) 会社名を 担当者と電話の間(連絡先の中)へ
  {
    const g = await L.gripOf(page, 'company');
    const phone = await L.headerBox(page, 'phone');
    let ind;
    await L.dragFrom(page, g, { x: phone.x + 5, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `03-${motion}-2-company-into-contact`); } });
    console.log('2 会社名→担当者と電話の間: indicator', JSON.stringify(ind), '=>', await L.order(page));
  }
  await reload();
  // 3) 配送のグループの掴み手で、顧客の前へ
  {
    const g = await L.groupGripOf(page, 'shipping');
    console.log('  配送の掴み手', JSON.stringify(g));
    const cust = await L.groupBox(page, 'customer');
    let ind;
    await L.dragFrom(page, g, { x: cust.x + 10, y: g.y + 60 }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `03-${motion}-3-shipping-group-before-customer`); } });
    console.log('3 配送グループ→顧客の前: indicator', JSON.stringify(ind), '=>', await L.order(page));
    await L.shot(page, `03-${motion}-3-after`);
  }
  await reload();
  // 4) メモを 顧客と配送の間へ
  {
    const g = await L.gripOf(page, 'memo');
    const addr = await L.headerBox(page, 'address');
    let ind;
    await L.dragFrom(page, g, { x: addr.x + 5, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `03-${motion}-4-memo-between`); } });
    console.log('4 メモ→顧客と配送の間: indicator', JSON.stringify(ind), '=>', await L.order(page));
    await L.shot(page, `03-${motion}-4-after`);
  }
  await reload();
  // 5) メモを 配送の真ん中(配送日と状態の間)へ
  {
    const g = await L.gripOf(page, 'memo');
    const st = await L.headerBox(page, 'status');
    let ind;
    await L.dragFrom(page, g, { x: st.x + 5, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); await L.shot(page, `03-${motion}-5-memo-into-shipping`); } });
    console.log('5 メモ→配送日と状態の間: indicator', JSON.stringify(ind), '=>', await L.order(page));
  }
  await reload();
  // 6) 単価を 数量の前へ(グループ内)→ Esc
  {
    const g = await L.gripOf(page, 'unitPrice');
    const q = await L.headerBox(page, 'qty');
    await L.dragFrom(page, g, { x: q.x + 5, y: g.y }, { cancel: true });
    console.log('6 単価→数量の前 + Esc =>', await L.order(page));
    await L.shot(page, `03-${motion}-6-esc`);
  }
  {
    const g = await L.gripOf(page, 'unitPrice');
    const q = await L.headerBox(page, 'qty');
    await L.dragFrom(page, g, { x: q.x + 5, y: g.y });
    console.log('7 単価→数量の前 =>', await L.order(page));
  }
  // 8) グループの掴み手 + Esc
  {
    const g = await L.groupGripOf(page, 'money');
    const cust = await L.groupBox(page, 'customer');
    await L.dragFrom(page, g, { x: cust.x + 10, y: g.y + 60 }, { cancel: true });
    console.log('8 金額グループ→顧客の前 + Esc =>', await L.order(page));
  }
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
