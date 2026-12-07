const L = require('./lib.cjs');
const out = [];
const log = (...a) => { const s = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(s); console.log(s); };

async function typeIn(page, key, text, { wait = 450, clear = true } = {}) {
  const inp = L.input(page, key);
  await inp.click();
  if (clear) { await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); }
  await page.keyboard.type(text, { delay: 30 });
  await page.waitForTimeout(wait);
}

(async () => {
  const { browser, page, logs } = await L.open();
  // A: 品名(text, operators false)
  await typeIn(page, 'name', 'ボルト');
  log('A name=ボルト', await L.counts(page), 'expect', await L.expectCount(page, "r => r.name.toLowerCase().includes('ボルト')"), await L.filters(page), 'logLen', await L.logLen(page));
  // 大文字小文字
  await typeIn(page, 'name', 'cable');
  log('A2 name=cable', await L.counts(page), 'expect', await L.expectCount(page, "r => r.name.toLowerCase().includes('cable')"), (await L.filters(page)).columnFilters);
  await typeIn(page, 'name', '');
  log('A3 name cleared', await L.counts(page), (await L.filters(page)).columnFilters);

  // B: 単価(numberSet, operators on)に >1000 と打つ
  await typeIn(page, 'price', '>1000');
  const priceInp = L.input(page, 'price');
  log('B price >1000', await L.counts(page), 'expect', await L.expectCount(page, 'r => r.price != null && r.price > 1000'), JSON.stringify((await L.filters(page)).columnFilters), 'invalid?', await priceInp.getAttribute('aria-invalid'), 'opface', await L.cell(page, 'price').locator('.ssg-header-filter-operator-face').textContent());
  await page.screenshot({ path: '../shots/02-price-gt1000.png', clip: { x: 0, y: 160, width: 1440, height: 200 } });
  // 離れると
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  log('B after Esc', 'value', await priceInp.inputValue(), 'opface', await L.cell(page, 'price').locator('.ssg-header-filter-operator-face').textContent(), await L.activeInfo(page));

  // C: 範囲 10..20 を打つ(operators あり)
  await typeIn(page, 'price', '500..2000');
  log('C price 500..2000', await L.counts(page), 'expect', await L.expectCount(page, 'r => r.price != null && r.price >= 500 && r.price <= 2000'), JSON.stringify((await L.filters(page)).columnFilters.price), 'opface', await L.cell(page, 'price').locator('.ssg-header-filter-operator-face').textContent());
  // 全角
  await typeIn(page, 'price', '＞＝１，０００');
  log('C2 price 全角 >=1000', await L.counts(page), 'expect', await L.expectCount(page, 'r => r.price != null && r.price >= 1000'), JSON.stringify((await L.filters(page)).columnFilters.price));
  // 読めない式
  await typeIn(page, 'price', 'abc');
  log('C3 price abc', await L.counts(page), 'invalid', await priceInp.getAttribute('aria-invalid'), 'cls', await priceInp.getAttribute('class'), JSON.stringify((await L.filters(page)).columnFilters.price));
  await page.screenshot({ path: '../shots/03-price-invalid.png', clip: { x: 0, y: 160, width: 1440, height: 200 } });
  // 離れる(表を押す)
  await page.mouse.click(300, 450);
  await page.waitForTimeout(250);
  log('C4 after click table', 'value', await priceInp.inputValue(), 'invalid', await priceInp.getAttribute('aria-invalid'));

  // D: 在庫(number): 0、!=0
  await typeIn(page, 'stock', '0');
  log('D stock 0', await L.counts(page), 'expect(price>=1000 && stock==0)', await L.expectCount(page, 'r => r.price != null && r.price >= 1000 && r.stock === 0'), JSON.stringify((await L.filters(page)).columnFilters.stock));
  await typeIn(page, 'stock', '!=0');
  log('D2 stock !=0', await L.counts(page), 'expect', await L.expectCount(page, 'r => r.price != null && r.price >= 1000 && r.stock !== 0'), 'expect(null excluded)', await L.expectCount(page, 'r => r.price != null && r.price >= 1000 && r.stock != null && r.stock !== 0'), JSON.stringify((await L.filters(page)).columnFilters.stock));
  await typeIn(page, 'stock', '10..');
  log('D3 stock 10..', await L.counts(page), 'expect', await L.expectCount(page, 'r => r.price != null && r.price >= 1000 && r.stock != null && r.stock >= 10'), JSON.stringify((await L.filters(page)).columnFilters.stock));
  await typeIn(page, 'stock', '');
  await typeIn(page, 'price', '');
  log('D4 cleared', await L.counts(page), JSON.stringify((await L.filters(page)).columnFilters));

  // E: 入荷日(dateSet)
  await typeIn(page, 'arrival', '>=12/1');
  log('E arrival >=12/1', await L.counts(page), 'expect', await L.expectCount(page, "r => r.arrival != null && r.arrival >= '2026-12-01'"), JSON.stringify((await L.filters(page)).columnFilters.arrival), 'invalid', await L.input(page, 'arrival').getAttribute('aria-invalid'));
  await typeIn(page, 'arrival', '12/1..12/31');
  log('E2 arrival 12/1..12/31', await L.counts(page), 'expect', await L.expectCount(page, "r => r.arrival != null && r.arrival >= '2026-12-01' && r.arrival <= '2026-12-31'"), JSON.stringify((await L.filters(page)).columnFilters.arrival));
  await typeIn(page, 'arrival', '2026-03-17');
  log('E3 arrival =2026-03-17', await L.counts(page), 'expect', await L.expectCount(page, "r => r.arrival === '2026-03-17'"), JSON.stringify((await L.filters(page)).columnFilters.arrival));
  await typeIn(page, 'arrival', '>12/1');
  log('E4 arrival >12/1 (読めないはず)', await L.counts(page), 'invalid', await L.input(page, 'arrival').getAttribute('aria-invalid'), JSON.stringify((await L.filters(page)).columnFilters.arrival));
  await typeIn(page, 'arrival', '');
  log('E5 cleared', await L.counts(page));

  // F: 品番(textSet)の条件のボタン「で始まる」
  const opSel = L.cell(page, 'code').locator('select.ssg-header-filter-operator-select');
  log('F options', await opSel.evaluate((s) => [...s.options].map((o) => o.value + ':' + o.textContent)));
  await opSel.selectOption('startsWith');
  await page.waitForTimeout(100);
  await typeIn(page, 'code', 'bt-00');
  log('F code startsWith bt-00', await L.counts(page), 'expect', await L.expectCount(page, "r => r.code.toLowerCase().startsWith('bt-00')"), JSON.stringify((await L.filters(page)).columnFilters.code));
  await opSel.selectOption('blank');
  await page.waitForTimeout(450);
  log('F2 code blank', await L.counts(page), JSON.stringify((await L.filters(page)).columnFilters.code), 'input disabled?', await L.input(page, 'code').count());

  await opSel.selectOption('contains');
  await page.waitForTimeout(450);
  log('F3 code contains (after blank)', await L.counts(page), JSON.stringify((await L.filters(page)).columnFilters.code), 'val', await L.input(page, 'code').inputValue().catch(() => 'n/a'));

  // G: 仕入先(custom)
  await typeIn(page, 'supplier', 'やまだ');
  log('G supplier やまだ', await L.counts(page), 'expect', await L.expectCount(page, "r => r.supplier === '山田製作所'"), JSON.stringify((await L.filters(page)).columnFilters.supplier));
  await typeIn(page, 'supplier', 's-106');
  log('G2 supplier s-106', await L.counts(page), 'expect', await L.expectCount(page, "r => r.supplier === '佐藤ケーブル'"), JSON.stringify((await L.filters(page)).columnFilters.supplier));
  await typeIn(page, 'supplier', '');

  log('logLen', await L.logLen(page));
  log('CONSOLE', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')));
  require('fs').writeFileSync('../s02.out.txt', out.join('\n'));
  await browser.close();
})();
