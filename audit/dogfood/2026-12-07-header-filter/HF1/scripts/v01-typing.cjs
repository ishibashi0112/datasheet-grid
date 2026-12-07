const L = require('./lib.cjs');
const out = [];
const log = (...a) => { const s = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(s); console.log(s); };
async function typeIn(page, key, text) {
  await L.input(page, key).click();
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace');
  await page.keyboard.type(text, { delay: 40 });
  await L.settle(page);
}
const cf = async (page, k) => JSON.stringify((await L.filters(page)).columnFilters[k] ?? null);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  await page.screenshot({ path: '../shots/v01-initial.png' });
  await typeIn(page, 'name', 'ボルト');
  log('name ボルト', (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => r.name.toLowerCase().includes('ボルト')"), await cf(page, 'name'));
  await typeIn(page, 'name', 'CABLE');
  log('name CABLE', (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => r.name.toLowerCase().includes('cable')"), await cf(page, 'name'));
  await typeIn(page, 'name', '');
  log('name cleared', (await L.counts(page)).shown, await cf(page, 'name'));
  // numberSet (operators on) 
  for (const [t, exp] of [['>1000', 'r => r.price != null && r.price > 1000'], ['500..2000', 'r => r.price != null && r.price >= 500 && r.price <= 2000'], ['＞＝１，０００', 'r => r.price != null && r.price >= 1000'], ['!=0', 'r => r.price != null && r.price !== 0'], ['1,000', 'r => r.price === 1000'], ['≦500', 'r => r.price != null && r.price <= 500'], ['10〜20', 'r => r.price != null && r.price >= 10 && r.price <= 20'], ['100..', 'r => r.price != null && r.price >= 100'], ['..100', 'r => r.price != null && r.price <= 100'], ['<>0', 'r => r.price != null && r.price !== 0']]) {
    await typeIn(page, 'price', t);
    const inv = await L.input(page, 'price').getAttribute('aria-invalid');
    const face = await L.cell(page, 'price').locator('.ssg-header-filter-operator-face').textContent().catch(() => 'n/a');
    log(`price ${t}`, (await L.counts(page)).shown, 'exp', await L.expectCount(page, exp), 'inv', inv, 'face', face, await cf(page, 'price'));
  }
  await typeIn(page, 'price', 'abc');
  log('price abc', (await L.counts(page)).shown, 'inv', await L.input(page, 'price').getAttribute('aria-invalid'), await cf(page, 'price'));
  await page.screenshot({ path: '../shots/v01-invalid.png', clip: { x: 0, y: 100, width: 1440, height: 260 } });
  await page.mouse.click(700, 600); await page.waitForTimeout(300);
  log('after blur value', await L.input(page, 'price').inputValue(), 'face', await L.cell(page, 'price').locator('.ssg-header-filter-operator-face').textContent().catch(() => 'n/a'), 'inv', await L.input(page, 'price').getAttribute('aria-invalid'));
  await typeIn(page, 'price', '');
  log('price cleared', (await L.counts(page)).shown, await cf(page, 'price'));
  // number(stock)
  for (const [t, exp] of [['0', 'r => r.stock === 0'], ['!=0', 'r => r.stock != null && r.stock !== 0'], ['10..', 'r => r.stock != null && r.stock >= 10'], ['>=4000', 'r => r.stock != null && r.stock >= 4000']]) {
    await typeIn(page, 'stock', t);
    log(`stock ${t}`, (await L.counts(page)).shown, 'exp', await L.expectCount(page, exp), await cf(page, 'stock'));
  }
  await typeIn(page, 'stock', '');
  // dateSet
  for (const [t, exp] of [['>=12/1', "r => r.arrival != null && r.arrival >= '2026-12-01'"], ['12/1..12/31', "r => r.arrival != null && r.arrival >= '2026-12-01' && r.arrival <= '2026-12-31'"], ['2026-03-17', "r => r.arrival === '2026-03-17'"], ['20260317', "r => r.arrival === '2026-03-17'"], ['<=1/31', "r => r.arrival != null && r.arrival <= '2026-01-31'"], ['!=2026-03-17', "r => r.arrival != null && r.arrival !== '2026-03-17'"], ['＞＝１２／１', "r => r.arrival != null && r.arrival >= '2026-12-01'"]]) {
    await typeIn(page, 'arrival', t);
    log(`arrival ${t}`, (await L.counts(page)).shown, 'exp', await L.expectCount(page, exp), 'inv', await L.input(page, 'arrival').getAttribute('aria-invalid'), 'face', await L.cell(page, 'arrival').locator('.ssg-header-filter-operator-face').textContent().catch(() => 'n/a'), await cf(page, 'arrival'));
  }
  await typeIn(page, 'arrival', '>12/1');
  log('arrival >12/1', (await L.counts(page)).shown, 'inv', await L.input(page, 'arrival').getAttribute('aria-invalid'), await cf(page, 'arrival'), 'title', await L.input(page, 'arrival').getAttribute('title'));
  await typeIn(page, 'arrival', '');
  // custom
  for (const [t, exp] of [['やまだ', "r => r.supplier === '山田製作所'"], ['s-106', "r => r.supplier === '佐藤ケーブル'"], ['ACME', "r => r.supplier === 'Acme Parts'"]]) {
    await typeIn(page, 'supplier', t);
    log(`supplier ${t}`, (await L.counts(page)).shown, 'exp', await L.expectCount(page, exp), await cf(page, 'supplier'));
  }
  await typeIn(page, 'supplier', '');
  // textSet code: contains
  await typeIn(page, 'code', 'br-01');
  log('code br-01', (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => r.code.toLowerCase().includes('br-01')"), await cf(page, 'code'));
  await typeIn(page, 'code', '');
  log('final', (await L.counts(page)).shown, JSON.stringify((await L.filters(page)).columnFilters), 'logLen', await L.logLen(page));
  log('CONSOLE', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')));
  await browser.close();
})();
